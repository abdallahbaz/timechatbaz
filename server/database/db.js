const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../../data/telegram.db');

let db = null;

// Initialize database
async function initDatabase() {
    const SQL = await initSqlJs();
    
    // Load existing database or create new one
    if (fs.existsSync(dbPath)) {
        const filebuffer = fs.readFileSync(dbPath);
        db = new SQL.Database(filebuffer);
    } else {
        db = new SQL.Database();
    }
    
    return db;
}

// Save database to file
function saveDatabase() {
    if (!db) return;
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
}

// Helper functions
const query = (sql, params = []) => {
    if (!db) throw new Error('Database not initialized');
    try {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        const results = [];
        while (stmt.step()) {
            results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
    } catch (error) {
        console.error('Query error:', error);
        throw error;
    }
};

const queryOne = (sql, params = []) => {
    const results = query(sql, params);
    return results.length > 0 ? results[0] : null;
};

const execute = (sql, params = []) => {
    if (!db) throw new Error('Database not initialized');
    try {
        db.run(sql, params);
        saveDatabase();
        return {
            lastInsertRowid: db.exec("SELECT last_insert_rowid() as id")[0]?.values[0]?.[0] || 0,
            changes: 1
        };
    } catch (error) {
        console.error('Execute error:', error);
        throw error;
    }
};

module.exports = {
    initDatabase,
    saveDatabase,
    query,
    queryOne,
    execute,
    getDb: () => db
};