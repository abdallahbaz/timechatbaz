const express = require('express');
const { query, queryOne, execute } = require('../database/db');
const authMiddleware = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

// Get messages for a chat
router.get('/:chatId', authMiddleware, (req, res) => {
    try {
        const { chatId } = req.params;
        const { limit = 50, before } = req.query;

        // Verify user is member
        const member = queryOne(
            'SELECT id FROM chat_members WHERE chat_id = ? AND user_id = ?',
            [chatId, req.user.id]
        );

        if (!member) {
            return res.status(403).json({ error: 'ليس لديك صلاحية للوصول' });
        }

        let sql = `
            SELECT 
                m.*,
                u.username as sender_username,
                u.avatar as sender_avatar,
                (
                    SELECT json_group_array(
                        json_object(
                            'reaction', mr.reaction,
                            'count', (SELECT COUNT(*) FROM message_reactions WHERE message_id = m.id AND reaction = mr.reaction)
                        )
                    )
                    FROM (SELECT DISTINCT reaction FROM message_reactions WHERE message_id = m.id) mr
                ) as reactions
            FROM messages m
            INNER JOIN users u ON m.sender_id = u.id
            WHERE m.chat_id = ? AND m.is_deleted = 0
        `;

        const params = [chatId];

        if (before) {
            sql += ' AND m.id < ?';
            params.push(before);
        }

        sql += ' ORDER BY m.created_at DESC LIMIT ?';
        params.push(parseInt(limit));

        const messages = query(sql, params).reverse();

        res.json({ messages });
    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Send message
router.post('/', authMiddleware, (req, res) => {
    try {
        const { chatId, content, type = 'text', replyToId } = req.body;

        if (!chatId) {
            return res.status(400).json({ error: 'معرف الدردشة مطلوب' });
        }

        // Verify user is member
        const member = queryOne(
            'SELECT id FROM chat_members WHERE chat_id = ? AND user_id = ?',
            [chatId, req.user.id]
        );

        if (!member) {
            return res.status(403).json({ error: 'ليس لديك صلاحية للوصول' });
        }

        // Insert message
        const result = execute(
            'INSERT INTO messages (chat_id, sender_id, content, type, reply_to_id) VALUES (?, ?, ?, ?, ?)',
            [chatId, req.user.id, content, type, replyToId || null]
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

        res.status(201).json({ message });
    } catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Upload and send file
router.post('/file', authMiddleware, upload.single('file'), (req, res) => {
    try {
        const { chatId, replyToId } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ error: 'لم يتم رفع ملف' });
        }

        // Determine message type
        let type = 'file';
        if (file.mimetype.startsWith('image/')) {
            type = 'image';
        } else if (file.mimetype.startsWith('video/')) {
            type = 'video';
        } else if (file.mimetype.startsWith('audio/')) {
            type = 'audio';
        }

        // Insert message
        const fileUrl = `/uploads/${file.path.split('uploads')[1].replace(/\\/g, '/')}`;
        const result = execute(
            'INSERT INTO messages (chat_id, sender_id, type, file_url, file_name, file_size, reply_to_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [chatId, req.user.id, type, fileUrl, file.originalname, file.size, replyToId || null]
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

        res.status(201).json({ message });
    } catch (error) {
        console.error('Upload file error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Edit message
router.put('/:messageId', authMiddleware, (req, res) => {
    try {
        const { messageId } = req.params;
        const { content } = req.body;

        // Verify ownership
        const message = queryOne(
            'SELECT * FROM messages WHERE id = ? AND sender_id = ?',
            [messageId, req.user.id]
        );

        if (!message) {
            return res.status(404).json({ error: 'الرسالة غير موجودة أو ليس لديك صلاحية' });
        }

        execute(
            'UPDATE messages SET content = ?, is_edited = 1, edited_at = CURRENT_TIMESTAMP WHERE id = ?',
            [content, messageId]
        );

        res.json({ message: 'تم تعديل الرسالة' });
    } catch (error) {
        console.error('Edit message error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Delete message
router.delete('/:messageId', authMiddleware, (req, res) => {
    try {
        const { messageId } = req.params;

        // Verify ownership
        const message = queryOne(
            'SELECT * FROM messages WHERE id = ? AND sender_id = ?',
            [messageId, req.user.id]
        );

        if (!message) {
            return res.status(404).json({ error: 'الرسالة غير موجودة أو ليس لديك صلاحية' });
        }

        execute('UPDATE messages SET is_deleted = 1 WHERE id = ?', [messageId]);

        res.json({ message: 'تم حذف الرسالة' });
    } catch (error) {
        console.error('Delete message error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Add reaction
router.post('/:messageId/reaction', authMiddleware, (req, res) => {
    try {
        const { messageId } = req.params;
        const { reaction } = req.body;

        if (!reaction) {
            return res.status(400).json({ error: 'التفاعل مطلوب' });
        }

        // Check if already reacted
        const existing = queryOne(
            'SELECT id FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?',
            [messageId, req.user.id, reaction]
        );

        if (existing) {
            // Remove reaction
            execute(
                'DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?',
                [messageId, req.user.id, reaction]
            );
        } else {
            // Add reaction
            execute(
                'INSERT INTO message_reactions (message_id, user_id, reaction) VALUES (?, ?, ?)',
                [messageId, req.user.id, reaction]
            );
        }

        res.json({ message: 'تم' });
    } catch (error) {
        console.error('Add reaction error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Mark as read
router.post('/:chatId/read', authMiddleware, (req, res) => {
    try {
        const { chatId } = req.params;
        const { messageId } = req.body;

        // Get all unread messages
        const messages = query(`
            SELECT m.id
            FROM messages m
            LEFT JOIN message_status ms ON m.id = ms.message_id AND ms.user_id = ?
            WHERE m.chat_id = ? AND m.sender_id != ? AND m.id <= ?
            AND (ms.status IS NULL OR ms.status != 'read')
        `, [req.user.id, chatId, req.user.id, messageId]);

        messages.forEach(msg => {
            execute(
                `INSERT OR REPLACE INTO message_status (message_id, user_id, status) 
                 VALUES (?, ?, 'read')`,
                [msg.id, req.user.id]
            );
        });

        res.json({ message: 'تم التحديث' });
    } catch (error) {
        console.error('Mark as read error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

module.exports = router;