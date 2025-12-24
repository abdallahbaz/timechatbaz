const jwt = require('jsonwebtoken');
const config = require('../config');
const { queryOne, execute, query } = require('../database/db');

// Store active connections
const users = new Map(); // userId -> socketId
const sockets = new Map(); // socketId -> userId
const userLastConnection = new Map(); // userId -> timestamp
const MIN_RECONNECT_INTERVAL = 2000; // 2 seconds minimum between connections

function initializeSocket(io) {
    // Authentication middleware
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        
        if (!token) {
            return next(new Error('Authentication error'));
        }

        try {
            const decoded = jwt.verify(token, config.jwtSecret);
            socket.userId = decoded.userId;
            
            // Check if reconnecting too fast
            const lastConnection = userLastConnection.get(decoded.userId);
            if (lastConnection) {
                const timeSinceLastConnection = Date.now() - lastConnection;
                if (timeSinceLastConnection < MIN_RECONNECT_INTERVAL) {
                    console.log(`⚠️ User ${decoded.userId} reconnecting too fast (${timeSinceLastConnection}ms), rejecting...`);
                    return next(new Error('Reconnecting too fast'));
                }
            }
            
            userLastConnection.set(decoded.userId, Date.now());
            next();
        } catch (error) {
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', (socket) => {
        const userId = socket.userId;
        
        // Check if user already has an active connection
        const existingSocketId = users.get(userId);
        if (existingSocketId && existingSocketId !== socket.id) {
            console.log(`⚠️ User ${userId} already connected, disconnecting old socket ${existingSocketId}`);
            const existingSocket = io.sockets.sockets.get(existingSocketId);
            if (existingSocket) {
                existingSocket.disconnect(true);
            }
        }

        console.log(`✅ User connected: ${userId} (socket: ${socket.id})`);

        // Store connection
        users.set(userId, socket.id);
        sockets.set(socket.id, userId);

        // Update user status
        execute('UPDATE users SET is_online = 1, last_seen = CURRENT_TIMESTAMP WHERE id = ?', [userId]);

        // Notify user's contacts
        const contacts = query(`
            SELECT DISTINCT cm2.user_id
            FROM chat_members cm1
            INNER JOIN chat_members cm2 ON cm1.chat_id = cm2.chat_id
            WHERE cm1.user_id = ? AND cm2.user_id != ?
        `, [userId, userId]);

        contacts.forEach(contact => {
            const contactSocket = users.get(contact.user_id);
            if (contactSocket) {
                io.to(contactSocket).emit('user:status', {
                    userId,
                    isOnline: true
                });
            }
        });

        // Join user's chat rooms
        const userChats = query(`
            SELECT chat_id FROM chat_members WHERE user_id = ?
        `, [userId]);

        userChats.forEach(chat => {
            socket.join(`chat:${chat.chat_id}`);
        });

        // Handle new message
        socket.on('message:send', async (data) => {
            try {
                const { chatId, content, type = 'text', replyToId } = data;

                // Verify membership
                const member = queryOne(
                    'SELECT id FROM chat_members WHERE chat_id = ? AND user_id = ?',
                    [chatId, userId]
                );

                if (!member) {
                    return socket.emit('error', { message: 'ليس لديك صلاحية' });
                }

                // Save message
                const result = execute(
                    'INSERT INTO messages (chat_id, sender_id, content, type, reply_to_id) VALUES (?, ?, ?, ?, ?)',
                    [chatId, userId, content, type, replyToId || null]
                );

                const message = queryOne(`
                    SELECT 
                        m.*,
                        u.username as sender_username,
                        u.avatar as sender_avatar
                    FROM messages m
                    INNER JOIN users u ON m.sender_id = u.id
                    WHERE m.id = ?
                `, [result.lastInsertRowid]);

                // Update chat timestamp
                execute('UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [chatId]);

                // Broadcast to chat room
                io.to(`chat:${chatId}`).emit('message:new', message);

                // Send delivery status to other members
                const members = query(
                    'SELECT user_id FROM chat_members WHERE chat_id = ? AND user_id != ?',
                    [chatId, userId]
                );

                members.forEach(member => {
                    execute(
                        `INSERT INTO message_status (message_id, user_id, status) VALUES (?, ?, 'delivered')`,
                        [message.id, member.user_id]
                    );
                });
            } catch (error) {
                console.error('Send message error:', error);
                socket.emit('error', { message: 'حدث خطأ في إرسال الرسالة' });
            }
        });

        // Handle typing indicator
        socket.on('typing:start', (data) => {
            const { chatId } = data;
            socket.to(`chat:${chatId}`).emit('typing:start', {
                chatId,
                userId,
                username: data.username
            });
        });

        socket.on('typing:stop', (data) => {
            const { chatId } = data;
            socket.to(`chat:${chatId}`).emit('typing:stop', {
                chatId,
                userId
            });
        });

        // Handle message read
        socket.on('message:read', (data) => {
            const { messageId, chatId } = data;

            try {
                execute(
                    `INSERT OR REPLACE INTO message_status (message_id, user_id, status) 
                     VALUES (?, ?, 'read')`,
                    [messageId, userId]
                );

                // Notify sender
                const message = queryOne('SELECT sender_id FROM messages WHERE id = ?', [messageId]);
                if (message) {
                    const senderSocket = users.get(message.sender_id);
                    if (senderSocket) {
                        io.to(senderSocket).emit('message:read', {
                            messageId,
                            userId,
                            chatId
                        });
                    }
                }
            } catch (error) {
                console.error('Mark read error:', error);
            }
        });

        // Handle message edit
        socket.on('message:edit', (data) => {
            try {
                const { messageId, content } = data;

                const message = queryOne(
                    'SELECT * FROM messages WHERE id = ? AND sender_id = ?',
                    [messageId, userId]
                );

                if (!message) {
                    return socket.emit('error', { message: 'الرسالة غير موجودة' });
                }

                execute(
                    'UPDATE messages SET content = ?, is_edited = 1, edited_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [content, messageId]
                );

                io.to(`chat:${message.chat_id}`).emit('message:edited', {
                    messageId,
                    content,
                    editedAt: new Date()
                });
            } catch (error) {
                console.error('Edit message error:', error);
            }
        });

        // Handle message delete
        socket.on('message:delete', (data) => {
            try {
                const { messageId } = data;

                const message = queryOne(
                    'SELECT * FROM messages WHERE id = ? AND sender_id = ?',
                    [messageId, userId]
                );

                if (!message) {
                    return socket.emit('error', { message: 'الرسالة غير موجودة' });
                }

                execute('UPDATE messages SET is_deleted = 1 WHERE id = ?', [messageId]);

                io.to(`chat:${message.chat_id}`).emit('message:deleted', { messageId });
            } catch (error) {
                console.error('Delete message error:', error);
            }
        });

        // Handle reaction
        socket.on('message:react', (data) => {
            try {
                const { messageId, reaction } = data;

                const message = queryOne('SELECT chat_id FROM messages WHERE id = ?', [messageId]);
                if (!message) return;

                const existing = queryOne(
                    'SELECT id FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?',
                    [messageId, userId, reaction]
                );

                if (existing) {
                    execute(
                        'DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?',
                        [messageId, userId, reaction]
                    );
                } else {
                    execute(
                        'INSERT INTO message_reactions (message_id, user_id, reaction) VALUES (?, ?, ?)',
                        [messageId, userId, reaction]
                    );
                }

                // Get updated reactions
                const reactions = query(`
                    SELECT reaction, COUNT(*) as count
                    FROM message_reactions
                    WHERE message_id = ?
                    GROUP BY reaction
                `, [messageId]);

                io.to(`chat:${message.chat_id}`).emit('message:reaction', {
                    messageId,
                    reactions
                });
            } catch (error) {
                console.error('React error:', error);
            }
        });

        // Handle disconnect
        socket.on('disconnect', (reason) => {
            console.log(`❌ User disconnected: ${userId} (socket: ${socket.id}, reason: ${reason})`);

            // Only clean up if this is the current socket for this user
            if (users.get(userId) === socket.id) {
                users.delete(userId);
            }
            sockets.delete(socket.id);

            // Update user status (with slight delay to avoid status flickering)
            setTimeout(() => {
                // Check if user has reconnected
                if (!users.has(userId)) {
                    execute('UPDATE users SET is_online = 0, last_seen = CURRENT_TIMESTAMP WHERE id = ?', [userId]);
                }
            }, 1000);

            // Notify contacts
            const contacts = query(`
                SELECT DISTINCT cm2.user_id
                FROM chat_members cm1
                INNER JOIN chat_members cm2 ON cm1.chat_id = cm2.chat_id
                WHERE cm1.user_id = ? AND cm2.user_id != ?
            `, [userId, userId]);

            contacts.forEach(contact => {
                const contactSocket = users.get(contact.user_id);
                if (contactSocket) {
                    io.to(contactSocket).emit('user:status', {
                        userId,
                        isOnline: false,
                        lastSeen: new Date()
                    });
                }
            });
        });
    });

    return io;
}

module.exports = initializeSocket;