const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { query, queryOne, execute } = require('../database/db');
const config = require('../config');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', [
    body('username').trim().isLength({ min: 3 }).withMessage('اسم المستخدم يجب أن يكون 3 أحرف على الأقل'),
    body('email').isEmail().withMessage('البريد الإلكتروني غير صالح'),
    body('password').isLength({ min: 6 }).withMessage('كلمة المرور يجب أن تكون 6 أحرف على الأقل'),
    body('profile_name').trim().notEmpty().withMessage('اسم البروفايل مطلوب'),
    body('phone').trim().notEmpty().withMessage('رقم الهاتف مطلوب'),
    body('age').isInt({ min: 13, max: 120 }).withMessage('العمر يجب أن يكون بين 13 و 120')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });
        }

        const { username, email, password, profile_name, phone, age } = req.body;

        // Check if user exists
        const existingUser = queryOne(
            'SELECT id FROM users WHERE username = ? OR email = ?',
            [username, email]
        );

        if (existingUser) {
            return res.status(400).json({ error: 'اسم المستخدم أو البريد الإلكتروني موجود بالفعل' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const result = execute(
            'INSERT INTO users (username, email, password, profile_name, phone, age) VALUES (?, ?, ?, ?, ?, ?)',
            [username, email, hashedPassword, profile_name, phone, age]
        );

        const user = queryOne('SELECT id, username, email, profile_name, phone, age, avatar, bio, status FROM users WHERE id = ?', [result.lastInsertRowid]);

        // Generate token
        const token = jwt.sign({ userId: user.id }, config.jwtSecret, {
            expiresIn: config.jwtExpiresIn
        });

        res.status(201).json({
            message: 'تم التسجيل بنجاح',
            user,
            token
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Login
router.post('/login', [
    body('username').trim().notEmpty(),
    body('password').notEmpty()
], async (req, res) => {
    try {
        const { username, password } = req.body;

        // Find user
        const user = queryOne(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        if (!user) {
            return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
        }

        // Verify password
        const isValid = await bcrypt.compare(password, user.password);

        if (!isValid) {
            return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
        }

        // Update online status
        execute('UPDATE users SET is_online = 1, last_seen = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);

        // Generate token
        const token = jwt.sign({ userId: user.id }, config.jwtSecret, {
            expiresIn: config.jwtExpiresIn
        });

        const { password: _, ...userWithoutPassword } = user;

        res.json({
            message: 'تم تسجيل الدخول بنجاح',
            user: userWithoutPassword,
            token
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Get current user
router.get('/me', authMiddleware, (req, res) => {
    try {
        const user = queryOne(
            'SELECT id, username, email, avatar, bio, status, is_online, last_seen FROM users WHERE id = ?',
            [req.user.id]
        );

        res.json({ user });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// Update profile
router.put('/profile', authMiddleware, async (req, res) => {
    try {
        const { username, bio, status } = req.body;
        
        execute(
            'UPDATE users SET username = ?, bio = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [username, bio, status, req.user.id]
        );

        const user = queryOne(
            'SELECT id, username, email, avatar, bio, status FROM users WHERE id = ?',
            [req.user.id]
        );

        res.json({ message: 'تم تحديث الملف الشخصي', user });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

module.exports = router;