const { initDatabase, saveDatabase, getDb } = require('./db');
const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, 'schema.sql');
const dataDir = path.join(__dirname, '../../data');

async function initialize() {
    // Ensure data directory exists
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }

    // Initialize database
    await initDatabase();
    const db = getDb();

    // Read and execute schema
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // Split by semicolon and execute each statement
    const statements = schema.split(';').filter(s => s.trim());
    
    for (const statement of statements) {
        if (statement.trim()) {
            db.run(statement);
        }
    }
    
    // Save database
    saveDatabase();

    console.log('✅ Database initialized successfully');
    console.log('📊 Tables created:');
    
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
    if (tables.length > 0) {
        tables[0].values.forEach(row => {
            console.log(`   - ${row[0]}`);
        });
    }
}

initialize().catch(error => {
    console.error('❌ Database initialization failed:', error);
    process.exit(1);
});