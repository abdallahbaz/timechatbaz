const jwt = require('jsonwebtoken');
const config = require('../config');
const { queryOne } = require('../database/db');

const authMiddleware = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ error: 'لم يتم توفير رمز المصادقة' });
        }

        const decoded = jwt.verify(token, config.jwtSecret);
        
        // Verify user still exists
        const user = queryOne('SELECT id, username, email FROM users WHERE id = ?', [decoded.userId]);
        
        if (!user) {
            return res.status(401).json({ error: 'المستخدم غير موجود' });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'رمز مصادقة غير صالح' });
    }
};

module.exports = authMiddleware;