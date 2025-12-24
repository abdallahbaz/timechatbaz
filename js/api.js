/* ================= API Configuration ================= */
const API_BASE_URL = 'http://localhost:5000/api';

class API {
    constructor() {
        this.token = localStorage.getItem('token') || null;
    }

    setToken(token) {
        this.token = token;
        localStorage.setItem('token', token);
    }

    clearToken() {
        this.token = null;
        localStorage.removeItem('token');
    }

    async request(endpoint, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                ...options,
                headers
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || data.message || 'حدث خطأ في الاتصال');
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                throw new Error('فشل الاتصال بالسيرفر. تأكد من تشغيله على http://localhost:3000');
            }
            throw error;
        }
    }

    // Auth
    async register(username, email, password, profileName, phone, age) {
        const data = await this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ username, email, password, profile_name: profileName, phone, age: parseInt(age) })
        });
        
        if (data.token) {
            this.setToken(data.token);
        }
        
        return data;
    }

    async login(username, password) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        
        if (data.token) {
            this.setToken(data.token);
        }
        
        return data;
    }

    async getCurrentUser() {
        return await this.request('/auth/me');
    }

    async updateProfile(updates) {
        return await this.request('/auth/profile', {
            method: 'PUT',
            body: JSON.stringify(updates)
        });
    }

    // Chats
    async getChats() {
        return await this.request('/chats');
    }

    async createPrivateChat(userId) {
        return await this.request('/chats/private', {
            method: 'POST',
            body: JSON.stringify({ userId })
        });
    }

    async createGroupChat(name, description, memberIds) {
        return await this.request('/chats/group', {
            method: 'POST',
            body: JSON.stringify({ name, description, memberIds })
        });
    }

    async getChatDetails(chatId) {
        return await this.request(`/chats/${chatId}`);
    }

    async searchUsers(query) {
        return await this.request(`/chats/search/users?q=${encodeURIComponent(query)}`);
    }

    // Messages
    async getMessages(chatId, limit = 50, before = null) {
        let url = `/messages/${chatId}?limit=${limit}`;
        if (before) {
            url += `&before=${before}`;
        }
        return await this.request(url);
    }

    async sendMessage(chatId, content, type = 'text', replyToId = null) {
        return await this.request('/messages', {
            method: 'POST',
            body: JSON.stringify({ chatId, content, type, replyToId })
        });
    }

    async uploadFile(chatId, file, replyToId = null) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('chatId', chatId);
        if (replyToId) {
            formData.append('replyToId', replyToId);
        }

        const headers = {};
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        const response = await fetch(`${API_BASE_URL}/messages/file`, {
            method: 'POST',
            headers,
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'فشل رفع الملف');
        }

        return data;
    }

    async editMessage(messageId, content) {
        return await this.request(`/messages/${messageId}`, {
            method: 'PUT',
            body: JSON.stringify({ content })
        });
    }

    async deleteMessage(messageId) {
        return await this.request(`/messages/${messageId}`, {
            method: 'DELETE'
        });
    }

    async addReaction(messageId, reaction) {
        return await this.request(`/messages/${messageId}/reaction`, {
            method: 'POST',
            body: JSON.stringify({ reaction })
        });
    }

    async markAsRead(chatId, messageId) {
        return await this.request(`/messages/${chatId}/read`, {
            method: 'POST',
            body: JSON.stringify({ messageId })
        });
    }
}

const api = new API();

/* ================= Mock Data for Demo ================= */
const MOCK_MODE = false; // Set to true for demo mode without backend

const mockUsers = [
    { id: 1, username: 'أحمد', email: 'ahmed@example.com', password: '123456' },
    { id: 2, username: 'فاطمة', email: 'fatima@example.com', password: '123456' },
];

const mockChats = [
    { id: 1, name: 'أحمد محمد', lastMessage: 'مرحباً، كيف حالك؟', time: '10:30', unread: 2, online: true },
    { id: 2, name: 'فاطمة علي', lastMessage: 'شكراً على المساعدة', time: 'أمس', unread: 0, online: false },
    { id: 3, name: 'مجموعة البرمجة', lastMessage: 'هل أكملتم المشروع؟', time: '12:45', unread: 5, online: true }
];

/* ================= Page-specific Logic ================= */

// Registration Page
if (document.getElementById('register-form')) {
    document.getElementById('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = document.getElementById('reg-username').value.trim();
        const profileName = document.getElementById('reg-profile-name').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const phone = document.getElementById('reg-phone').value.trim();
        const age = document.getElementById('reg-age').value.trim();
        const password = document.getElementById('reg-password').value.trim();
        const errorEl = document.getElementById('reg-error');
        
        try {
            errorEl.textContent = '';
            
            if (MOCK_MODE) {
                const user = { id: mockUsers.length + 1, username, email, profileName, phone, age };
                localStorage.setItem('currentUser', JSON.stringify(user));
                localStorage.setItem('token', 'mock-token-' + user.id);
            } else {
                await api.register(username, email, password, profileName, phone, age);
                const user = await api.getCurrentUser();
                localStorage.setItem('currentUser', JSON.stringify(user));
            }
            
            window.location.href = 'chat.html';
        } catch (error) {
            errorEl.textContent = error.message;
        }
    });
}

// Login Page
if (document.getElementById('login-form')) {
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value.trim();
        const errorEl = document.getElementById('login-error');
        
        try {
            errorEl.textContent = '';
            
            if (MOCK_MODE) {
                const user = mockUsers.find(u => (u.username === username || u.email === username) && u.password === password);
                if (!user) throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة');
                
                const userData = { ...user };
                delete userData.password;
                localStorage.setItem('currentUser', JSON.stringify(userData));
                localStorage.setItem('token', 'mock-token-' + user.id);
            } else {
                await api.login(username, password);
                const user = await api.getCurrentUser();
                localStorage.setItem('currentUser', JSON.stringify(user));
            }
            
            window.location.href = 'chat.html';
        } catch (error) {
            errorEl.textContent = error.message;
        }
    });
}

// Chat Page
if (document.getElementById('chat-list')) {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser) {
        window.location.href = 'login.html';
    }
    
    // Update user info
    const usernameEl = document.getElementById('current-username');
    const avatarEl = document.getElementById('header-avatar');
    
    if (usernameEl && currentUser) {
        usernameEl.textContent = currentUser.username;
    }
    
    if (avatarEl && currentUser) {
        avatarEl.textContent = currentUser.username.charAt(0).toUpperCase();
    }
    
    // Render chat list
    window.currentChatId = null;
    async function renderChatList() {
        const chatList = document.getElementById('chat-list');
        if (!chatList) return;
        
        try {
            let chats;
            if (MOCK_MODE) {
                chats = mockChats;
            } else {
                chats = await api.getChats();
            }

            if (!chats || chats.length === 0) {
                chatList.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--tg-hint);">لا توجد محادثات</div>';
                return;
            }

            chatList.innerHTML = chats.map(chat => {
                const name = chat.name || chat.username || 'مستخدم';
                const lastMsg = chat.lastMessage || (chat.last_message ? chat.last_message.content : '');
                const time = chat.time || (chat.updated_at ? new Date(chat.updated_at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) : '');
                const isOnline = chat.online || false;

                return `
                <div class="chat-item list-group-item list-group-item-action d-flex align-items-center p-3 border-0 border-bottom" onclick="selectChat(${chat.id})">
                    <div class="avatar-placeholder me-3 ${isOnline ? 'bg-success' : 'bg-secondary'}" style="width: 45px; height: 45px; border-radius: 50%;">
                        ${name.charAt(0).toUpperCase()}
                    </div>
                    <div class="flex-grow-1 overflow-hidden">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <h6 class="mb-0 text-truncate">${name}</h6>
                            <small class="text-muted" style="font-size: 0.75rem;">${time}</small>
                        </div>
                        <p class="mb-0 text-muted text-truncate small">${lastMsg}</p>
                    </div>
                    ${chat.unread > 0 ? `<span class="badge bg-primary rounded-pill ms-2">${chat.unread}</span>` : ''}
                </div>
            `}).join('');
        } catch (error) {
            console.error('Error loading chats:', error);
            chatList.innerHTML = '<div style="padding: 20px; text-align: center; color: red;">فشل تحميل المحادثات</div>';
        }
    }
    
    // جعل دالة تحديث القائمة متاحة عالمياً لاستخدامها بعد إنشاء المحادثة
    window.renderChatList = renderChatList;

    // تفعيل دالة إنشاء محادثة جديدة
    window.createNewChat = async function() {
        const username = prompt('أدخل اسم المستخدم أو البريد الإلكتروني للبحث:');
        if (!username) return;

        try {
            if (MOCK_MODE) {
                alert('هذه الميزة تتطلب الاتصال بالسيرفر');
                return;
            }

            const users = await api.searchUsers(username);
            if (!users || users.length === 0) {
                alert('لم يتم العثور على مستخدم بهذا الاسم');
                return;
            }

            const targetUser = users[0];
            if (confirm(`هل تريد بدء محادثة مع ${targetUser.username || targetUser.name}؟`)) {
                await api.createPrivateChat(targetUser.id);
                await window.renderChatList();
            }
        } catch (error) {
            console.error('Failed to create chat:', error);
            alert('فشل إنشاء المحادثة: ' + error.message);
        }
    };
    
    renderChatList();
    
    // Send message
    const messageInput = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    
    async function sendMessage() {
        const text = messageInput.value.trim();
        if (!text) return;
        
        try {
            if (!MOCK_MODE && window.currentChatId) {
                await api.sendMessage(window.currentChatId, text);
            }

            const messagesContainer = document.getElementById('messages');
            const messageHtml = `
                <div class="message sent d-flex justify-content-end mb-3">
                    <div class="message-bubble">
                        <div class="message-text">${text}</div>
                        <div class="message-time small text-end opacity-75 mt-1">${new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                </div>
            `;
            
            messagesContainer.insertAdjacentHTML('beforeend', messageHtml);
            messageInput.value = '';
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        } catch (error) {
            console.error('Failed to send message:', error);
            alert('فشل إرسال الرسالة، يرجى المحاولة مرة أخرى.');
        }
    }
    
    if (sendBtn) {
        sendBtn.addEventListener('click', sendMessage);
    }
    
    if (messageInput) {
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });
    }
}

/* ================= Global Functions ================= */
function goToProfile() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (user) {
        const info = `الاسم: ${user.username}\nالبريد: ${user.email}\nالهاتف: ${user.phone || 'غير متوفر'}`;
        alert('معلومات الملف الشخصي:\n\n' + info);
    } else {
        alert('يرجى تسجيل الدخول');
    }
}

function showSettings() {
    if (confirm('هل تريد تسجيل الخروج؟')) {
        localStorage.removeItem('token');
        localStorage.removeItem('currentUser');
        window.location.href = 'login.html';
    }
}

function searchInChat() {
    const query = prompt('أدخل النص للبحث داخل المحادثة:');
    if (!query) return;

    const messages = document.querySelectorAll('.message');
    let found = false;

    // إزالة التمييز السابق
    document.querySelectorAll('.message-bubble').forEach(b => b.style.border = 'none');

    messages.forEach(msg => {
        const textEl = msg.querySelector('.message-text');
        if (textEl && textEl.textContent.toLowerCase().includes(query.toLowerCase())) {
            const bubble = msg.querySelector('.message-bubble');
            if (bubble) {
                bubble.style.border = '2px solid #FFD700'; // إطار أصفر للتمييز
                if (!found) {
                    msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    found = true;
                }
            }
        }
    });

    if (!found) {
        alert('لم يتم العثور على نتائج.');
    }
}

async function attachFile() {
    if (!window.currentChatId) {
        alert('يرجى اختيار محادثة أولاً');
        return;
    }

    // إنشاء عنصر إدخال ملف مخفي
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*'; // قبول الصور فقط
    
    input.onchange = async function(e) {
        const file = e.target.files[0];
        if (!file) return;

        // التحقق من حجم الملف (مثلاً 5 ميجابايت)
        if (file.size > 5 * 1024 * 1024) {
            alert('حجم الصورة كبير جداً. الحد الأقصى 5 ميجابايت.');
            return;
        }

        try {
            let imageUrl;
            if (MOCK_MODE) {
                imageUrl = URL.createObjectURL(file); // عرض محلي في الوضع الوهمي
            } else {
                const response = await api.uploadFile(window.currentChatId, file);
                imageUrl = response.url || response.fileUrl || URL.createObjectURL(file);
            }

            const messagesContainer = document.getElementById('messages');
            const messageHtml = `
                <div class="message sent d-flex justify-content-end mb-3">
                    <div class="message-bubble">
                        <img src="${imageUrl}" alt="صورة مرسلة" style="max-width: 250px; border-radius: 10px; cursor: pointer;" onclick="window.open(this.src, '_blank')">
                        <div class="message-time small text-end opacity-75 mt-1">${new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                </div>
            `;
            
            messagesContainer.insertAdjacentHTML('beforeend', messageHtml);
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        } catch (error) {
            console.error('Upload failed:', error);
            alert('فشل رفع الصورة: ' + error.message);
        }
    };

    input.click();
}

function addEmoji() {
    const input = document.getElementById('message-input');
    if (!input) return;
    
    const emojis = ['😀', '😂', '😍', '👍', '❤️', '🔥', '🎉', '🤔', '😢', '😡', '👋', '✅'];
    let picker = document.getElementById('emoji-picker-popup');
    
    if (picker) {
        picker.remove();
        return;
    }
    
    picker = document.createElement('div');
    picker.id = 'emoji-picker-popup';
    picker.style.cssText = 'position: absolute; bottom: 70px; right: 20px; background: white; border: 1px solid #ddd; padding: 10px; border-radius: 8px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; z-index: 100; box-shadow: 0 2px 10px rgba(0,0,0,0.1);';
    
    emojis.forEach(char => {
        const btn = document.createElement('button');
        btn.textContent = char;
        btn.style.cssText = 'border: none; background: none; font-size: 20px; cursor: pointer; padding: 5px;';
        btn.onclick = () => {
            input.value += char;
            input.focus();
        };
        picker.appendChild(btn);
    });
    
    document.querySelector('.chat-input').appendChild(picker);
}

async function selectChat(chatId) {
    console.log('Selected chat:', chatId);
    window.currentChatId = chatId;
    
    const chatItems = document.querySelectorAll('.chat-item');
    chatItems.forEach(item => item.classList.remove('active'));
    if (event && event.currentTarget) event.currentTarget.classList.add('active', 'bg-light');

    const messagesContainer = document.getElementById('messages');
    if (!messagesContainer) return;

    messagesContainer.innerHTML = '<div class="system-message"><span class="system-badge">جاري التحميل...</span></div>';

    try {
        if (!MOCK_MODE) {
            const messages = await api.getMessages(chatId);
            messagesContainer.innerHTML = '';
            const currentUser = JSON.parse(localStorage.getItem('currentUser'));
            const msgsList = Array.isArray(messages) ? messages : (messages.messages || []);

            msgsList.forEach(msg => {
                const isSent = currentUser && (msg.senderId === currentUser.id || (msg.sender && msg.sender.id === currentUser.id));
                const time = new Date(msg.createdAt || msg.created_at || Date.now()).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
                const content = msg.content.startsWith('http') && (msg.content.match(/\.(jpg|jpeg|png|gif)$/) || msg.type === 'image') 
                    ? `<img src="${msg.content}" style="max-width: 200px; border-radius: 10px;">` 
                    : `<div class="message-text">${msg.content}</div>`;
                
                messagesContainer.insertAdjacentHTML('beforeend', `
                    <div class="message ${isSent ? 'sent d-flex justify-content-end' : 'received d-flex justify-content-start'} mb-3">
                        <div class="message-bubble">${content}<div class="message-time small ${isSent ? 'text-end' : 'text-start'} opacity-75 mt-1">${time}</div></div>
                    </div>
                `);
            });
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
    } catch (e) {
        console.error(e);
        messagesContainer.innerHTML = '<div class="system-message"><span class="system-badge">فشل التحميل</span></div>';
    }
}