const express = require('express');
const { query, queryOne, execute } = require('../database/db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Get all user's chats
router.get('/', authMiddleware, (req, res) => {
    try {
        const chats = query(`
            SELECT 
                c.id,
                c.type,
                c.name,
                c.avatar,
                c.updated_at,
                (
                    SELECT content 
                    FROM messages 
                    WHERE chat_id = c.id AND is_deleted = 0
                    ORDER BY created_at DESC 
                    LIMIT 1
                ) as last_message,
                (
                    SELECT created_at 
                    FROM messages 
                    WHERE chat_id = c.id AND is_deleted = 0
                    ORDER BY created_at DESC 
                    LIMIT 1
                ) as last_message_time,
                (
                    SELECT COUNT(*) 
                    FROM messages m
                    LEFT JOIN message_status ms ON m.id = ms.message_id AND ms.user_id = ?
                    WHERE m.chat_id = c.id 
                    AND m.sender_id != ?
                    AND m.is_deleted = 0
                    AND (ms.status IS NULL OR ms.status != 'read')
                ) as unread_count,
                cm.is_pinned,
                cm.is_muted
            FROM chats c
            INNER JOIN chat_members cm ON c.id = cm.chat_id
            WHERE cm.user_id = ?
            ORDER BY cm.is_pinned DESC, c.updated_at DESC
        `, [req.user.id, req.user.id, req.user.id]);

        res.json({ chats });
    } catch (error) {
        console.error('Get chats error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Create private chat
router.post('/private', authMiddleware, (req, res) => {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ error: 'معرف المستخدم مطلوب' });
        }

        // Check if chat already exists
        const existingChat = queryOne(`
            SELECT c.id
            FROM chats c
            INNER JOIN chat_members cm1 ON c.id = cm1.chat_id
            INNER JOIN chat_members cm2 ON c.id = cm2.chat_id
            WHERE c.type = 'private'
            AND cm1.user_id = ?
            AND cm2.user_id = ?
        `, [req.user.id, userId]);

        if (existingChat) {
            return res.json({ chatId: existingChat.id });
        }

        // Create new chat
        const result = execute('INSERT INTO chats (type) VALUES (?)', ['private']);
        const chatId = result.lastInsertRowid;

        // Add members
        execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', [chatId, req.user.id]);
        execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', [chatId, userId]);

        res.status(201).json({ chatId });
    } catch (error) {
        console.error('Create private chat error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Create group chat
router.post('/group', authMiddleware, (req, res) => {
    try {
        const { name, description, memberIds } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'اسم المجموعة مطلوب' });
        }

        // Create group
        const result = execute(
            'INSERT INTO chats (type, name, description, creator_id) VALUES (?, ?, ?, ?)',
            ['group', name, description, req.user.id]
        );
        const chatId = result.lastInsertRowid;

        // Add creator as admin
        execute('INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, ?)', 
            [chatId, req.user.id, 'admin']);

        // Add other members
        if (memberIds && Array.isArray(memberIds)) {
            memberIds.forEach(userId => {
                execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', 
                    [chatId, userId]);
            });
        }

        res.status(201).json({ chatId });
    } catch (error) {
        console.error('Create group error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Get chat details
router.get('/:chatId', authMiddleware, (req, res) => {
    try {
        const { chatId } = req.params;

        // Verify user is member
        const member = queryOne(
            'SELECT id FROM chat_members WHERE chat_id = ? AND user_id = ?',
            [chatId, req.user.id]
        );

        if (!member) {
            return res.status(403).json({ error: 'ليس لديك صلاحية للوصول' });
        }

        const chat = queryOne('SELECT * FROM chats WHERE id = ?', [chatId]);

        if (!chat) {
            return res.status(404).json({ error: 'الدردشة غير موجودة' });
        }

        // Get members
        const members = query(`
            SELECT 
                u.id, u.username, u.avatar, u.is_online, u.last_seen,
                cm.role
            FROM chat_members cm
            INNER JOIN users u ON cm.user_id = u.id
            WHERE cm.chat_id = ?
        `, [chatId]);

        res.json({ chat: { ...chat, members } });
    } catch (error) {
        console.error('Get chat details error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Search users
router.get('/search/users', authMiddleware, (req, res) => {
    try {
        const { q } = req.query;

        if (!q) {
            return res.json({ users: [] });
        }

        const users = query(`
            SELECT id, username, avatar, status, is_online
            FROM users
            WHERE id != ? AND (username LIKE ? OR email LIKE ?)
            LIMIT 50
        `, [req.user.id, `%${q}%`, `%${q}%`]);

        res.json({ users });
    } catch (error) {
        console.error('Search users error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

module.exports = router;