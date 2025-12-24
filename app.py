"""
TimeChat - Simple Python Backend
Flask server for TimeChat application
"""

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import jwt
import hashlib
from datetime import datetime, timedelta
import os

app = Flask(__name__, static_folder='.')
CORS(app)

# Configuration
SECRET_KEY = 'timechat-secret-key-change-in-production'
DATABASE = 'timechat.db'

# ===============================================
# Database Functions
# ===============================================

def get_db():
    """Get database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            profile_name TEXT,
            phone TEXT,
            age INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Chats table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS chats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            type TEXT DEFAULT 'private',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Messages table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (chat_id) REFERENCES chats (id),
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    conn.commit()
    conn.close()

def hash_password(password):
    """Hash password using SHA256"""
    return hashlib.sha256(password.encode()).hexdigest()

def generate_token(user_id):
    """Generate JWT token"""
    payload = {
        'user_id': user_id,
        'exp': datetime.utcnow() + timedelta(days=7)
    }
    return jwt.encode(payload, SECRET_KEY, algorithm='HS256')

def verify_token(token):
    """Verify JWT token"""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=['HS256'])
        return payload['user_id']
    except:
        return None

# ===============================================
# API Routes
# ===============================================

@app.route('/')
def index():
    """Serve index.html"""
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    """Serve static files"""
    return send_from_directory('.', path)

# Authentication
@app.route('/api/auth/register', methods=['POST'])
def register():
    """Register new user"""
    data = request.json
    
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    profile_name = data.get('profile_name', '')
    phone = data.get('phone', '')
    age = data.get('age', 0)
    
    if not username or not email or not password:
        return jsonify({'error': 'جميع الحقول مطلوبة'}), 400
    
    conn = get_db()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            INSERT INTO users (username, email, password, profile_name, phone, age)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (username, email, hash_password(password), profile_name, phone, age))
        
        conn.commit()
        user_id = cursor.lastrowid
        
        token = generate_token(user_id)
        
        user = {
            'id': user_id,
            'username': username,
            'email': email,
            'profile_name': profile_name,
            'phone': phone,
            'age': age
        }
        
        conn.close()
        
        return jsonify({'user': user, 'token': token}), 201
    
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({'error': 'اسم المستخدم أو البريد الإلكتروني موجود بالفعل'}), 400

@app.route('/api/auth/login', methods=['POST'])
def login():
    """Login user"""
    data = request.json
    
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({'error': 'اسم المستخدم وكلمة المرور مطلوبان'}), 400
    
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT * FROM users 
        WHERE (username = ? OR email = ?) AND password = ?
    ''', (username, username, hash_password(password)))
    
    user = cursor.fetchone()
    conn.close()
    
    if not user:
        return jsonify({'error': 'اسم المستخدم أو كلمة المرور غير صحيحة'}), 401
    
    token = generate_token(user['id'])
    
    user_data = {
        'id': user['id'],
        'username': user['username'],
        'email': user['email'],
        'profile_name': user['profile_name'],
        'phone': user['phone'],
        'age': user['age']
    }
    
    return jsonify({'user': user_data, 'token': token})

@app.route('/api/auth/me', methods=['GET'])
def get_current_user():
    """Get current user"""
    auth_header = request.headers.get('Authorization')
    
    if not auth_header:
        return jsonify({'error': 'غير مصرح'}), 401
    
    token = auth_header.replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'رمز غير صالح'}), 401
    
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,))
    user = cursor.fetchone()
    conn.close()
    
    if not user:
        return jsonify({'error': 'المستخدم غير موجود'}), 404
    
    user_data = {
        'id': user['id'],
        'username': user['username'],
        'email': user['email'],
        'profile_name': user['profile_name'],
        'phone': user['phone'],
        'age': user['age']
    }
    
    return jsonify({'user': user_data})

# Chats
@app.route('/api/chats', methods=['GET'])
def get_chats():
    """Get all chats"""
    # Mock data for now
    chats = [
        {'id': 1, 'name': 'أحمد محمد', 'last_message': 'مرحباً', 'last_message_time': datetime.now().isoformat()},
        {'id': 2, 'name': 'فاطمة علي', 'last_message': 'شكراً', 'last_message_time': datetime.now().isoformat()},
    ]
    
    return jsonify({'chats': chats})

# Messages
@app.route('/api/messages/<int:chat_id>', methods=['GET'])
def get_messages(chat_id):
    """Get messages for a chat"""
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT m.*, u.username 
        FROM messages m
        JOIN users u ON m.user_id = u.id
        WHERE m.chat_id = ?
        ORDER BY m.created_at DESC
        LIMIT 50
    ''', (chat_id,))
    
    messages = []
    for row in cursor.fetchall():
        messages.append({
            'id': row['id'],
            'chat_id': row['chat_id'],
            'user_id': row['user_id'],
            'username': row['username'],
            'content': row['content'],
            'created_at': row['created_at']
        })
    
    conn.close()
    
    return jsonify({'messages': messages})

@app.route('/api/messages', methods=['POST'])
def send_message():
    """Send a message"""
    auth_header = request.headers.get('Authorization')
    
    if not auth_header:
        return jsonify({'error': 'غير مصرح'}), 401
    
    token = auth_header.replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'رمز غير صالح'}), 401
    
    data = request.json
    chat_id = data.get('chatId')
    content = data.get('content')
    
    if not chat_id or not content:
        return jsonify({'error': 'البيانات غير مكتملة'}), 400
    
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        INSERT INTO messages (chat_id, user_id, content)
        VALUES (?, ?, ?)
    ''', (chat_id, user_id, content))
    
    conn.commit()
    message_id = cursor.lastrowid
    conn.close()
    
    return jsonify({'message_id': message_id, 'success': True}), 201

# ===============================================
# Initialize and Run
# ===============================================

if __name__ == '__main__':
    # Initialize database
    if not os.path.exists(DATABASE):
        print('🔧 Initializing database...')
        init_db()
        print('✅ Database created successfully!')
    
    print('=' * 50)
    print('🚀 TimeChat Server Starting...')
    print('=' * 50)
    print('📡 Server: http://localhost:5000')
    print('🌐 Frontend: http://localhost:5000')
    print('=' * 50)
    
    app.run(debug=True, host='0.0.0.0', port=5000)