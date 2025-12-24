const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const config = require('./config');
const { initDatabase } = require('./database/db');
const initializeSocket = require('./socket');

// Routes
const authRoutes = require('./routes/auth');
const chatsRoutes = require('./routes/chats');
const messagesRoutes = require('./routes/messages');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, '..')));
app.use('/uploads', express.static(path.join(__dirname, '..', config.uploadPath)));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/chats', chatsRoutes);
app.use('/api/messages', messagesRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
});

// Serve HTML files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'signin_users.html'));
});

// Initialize Socket.io
initializeSocket(io);

// Error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'حدث خطأ في الخادم' });
});

// Start server
server.listen(config.port, async () => {
    // Initialize database
    await initDatabase();
    console.log('');
    console.log('╔══════════════════════════════════════════╗');
    console.log('║         TimeChat Server Started         ║');
    console.log('║     Modern Cloud Messaging Platform     ║');
    console.log('╚══════════════════════════════════════════╝');
    console.log('');
    console.log(`🚀 Server: http://localhost:${config.port}`);
    console.log(`📡 Socket.io: Ready for connections`);
    console.log(`📁 Uploads: ${config.uploadPath}`);
    console.log(`🔒 JWT: ${config.jwtExpiresIn} expiry`);
    console.log('');
    console.log(`✨ Access the app: http://localhost:${config.port}`);
    console.log('');
    console.log('Press Ctrl+C to stop');
    console.log('');
});