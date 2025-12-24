# TimeChat 💬

TimeChat هو تطبيق دردشة حديث مبني باستخدام **Bootstrap 5.3.2** و **Socket.IO** للمحادثات الفورية.

## 🚀 المميزات

- ✅ واجهة مستخدم عصرية باستخدام Bootstrap 5.3.2
- ✅ دردشة فورية باستخدام WebSocket (Socket.IO)
- ✅ دعم كامل للغة العربية (RTL)
- ✅ نظام مصادقة آمن (JWT)
- ✅ رفع الملفات (صور، مقاطع فيديو، ملفات)
- ✅ تصميم متجاوب (Responsive Design)
- ✅ أيقونات Bootstrap Icons (2000+ أيقونة)
- ✅ ثيم مخصص بألوان متدرجة جميلة

## 📋 المتطلبات

- Node.js v18 أو أحدث
- npm v9 أو أحدث

## 🔧 التثبيت

### 1. تثبيت التبعيات

```bash
npm install
```

### 2. إعداد قاعدة البيانات

```bash
npm run init-db
```

### 3. تشغيل السيرفر

```bash
npm start
```

أو للتطوير مع إعادة التشغيل التلقائي:

```bash
npm run dev
```

## 🌐 الوصول للتطبيق

بعد تشغيل السيرفر، افتح المتصفح على:

- **الصفحة الرئيسية**: http://localhost:5000/
- **صفحة التسجيل**: http://localhost:5000/register_users.html
- **صفحة تسجيل الدخول**: http://localhost:5000/login.html
- **صفحة الدردشة**: http://localhost:5000/chat.html

## 📁 هيكل المشروع

```
TimeChat/
├── server/                  # ملفات السيرفر
│   ├── config/             # إعدادات السيرفر
│   ├── database/           # قاعدة البيانات
│   ├── middleware/         # Middleware (المصادقة، رفع الملفات)
│   ├── routes/             # API Routes
│   ├── socket/             # Socket.IO
│   └── index.js            # نقطة بداية السيرفر
├── css/                     # ملفات CSS
│   ├── bootstrap-theme.css # ثيم Bootstrap المخصص
│   └── style.css           # أنماط إضافية
├── js/                      # ملفات JavaScript
│   └── api.js              # API Client
├── uploads/                 # مجلد الملفات المرفوعة
├── data/                    # قاعدة البيانات
├── index.html              # صفحة البداية
├── register_users.html     # صفحة التسجيل
├── login.html              # صفحة تسجيل الدخول
├── chat.html               # صفحة الدردشة
├── package.json            # تبعيات Node.js
├── .env                    # متغيرات البيئة
└── README.md               # هذا الملف
```

## 🎨 Bootstrap Integration

TimeChat يستخدم **Bootstrap 5.3.2** الأحدث من https://getbootstrap.com/

### المكتبات المستخدمة:

- **Bootstrap 5.3.2 CSS** - Framework CSS كامل
- **Bootstrap Icons 1.11.1** - 2000+ أيقونة
- **Bootstrap 5.3.2 JS** - مكونات تفاعلية

### ثيم مخصص:

تم إنشاء ملف `css/bootstrap-theme.css` يحتوي على:
- ألوان مخصصة (سيان/أزرق)
- تدرجات لونية جميلة
- دعم RTL كامل
- ظلال وتأثيرات حركية
- أدوات مساعدة إضافية

لمزيد من التفاصيل، راجع [BOOTSTRAP_INTEGRATION.md](./BOOTSTRAP_INTEGRATION.md)

## 🔐 المصادقة

التطبيق يستخدم JWT (JSON Web Tokens) للمصادقة:
- التسجيل بالبريد الإلكتروني وكلمة المرور
- تشفير كلمات المرور باستخدام bcrypt
- توكنات JWT صالحة لمدة 7 أيام

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - تسجيل مستخدم جديد
- `POST /api/auth/login` - تسجيل الدخول
- `GET /api/auth/me` - الحصول على معلومات المستخدم الحالي
- `PUT /api/auth/profile` - تحديث الملف الشخصي

### Chats
- `GET /api/chats` - الحصول على جميع المحادثات
- `POST /api/chats/private` - إنشاء محادثة خاصة
- `POST /api/chats/group` - إنشاء محادثة جماعية

### Messages
- `GET /api/messages/:chatId` - الحصول على رسائل محادثة
- `POST /api/messages` - إرسال رسالة جديدة
- `DELETE /api/messages/:messageId` - حذف رسالة

## 🔌 Socket.IO Events

### Client → Server
- `join_chat` - الانضمام لمحادثة
- `send_message` - إرسال رسالة
- `typing` - إشعار بالكتابة

### Server → Client
- `new_message` - رسالة جديدة
- `user_typing` - مستخدم يكتب
- `user_online` - مستخدم متصل
- `user_offline` - مستخدم غير متصل

## 🛠️ التطوير

### تشغيل وضع التطوير

```bash
npm run dev
```

### متغيرات البيئة

انسخ `.env.example` إلى `.env` وعدّل القيم حسب الحاجة:

```env
PORT=5000
JWT_SECRET=your_secret_key_here
JWT_EXPIRES_IN=7d
```

## 📦 التبعيات الرئيسية

- **Express.js** - إطار عمل Node.js
- **Socket.IO** - WebSocket للدردشة الفورية
- **sql.js** - قاعدة بيانات SQLite
- **JWT** - مصادقة آمنة
- **Multer** - رفع الملفات
- **bcryptjs** - تشفير كلمات المرور

## 🌐 المتصفحات المدعومة

- ✅ Chrome (أحدث إصدار)
- ✅ Firefox (أحدث إصدار)
- ✅ Safari (أحدث إصدار)
- ✅ Edge (أحدث إصدار)
- ✅ متصفحات الهاتف المحمول

## 📝 الترخيص

MIT License

## 👥 المساهمة

المساهمات مرحب بها! يرجى فتح Issue أو Pull Request.

## 📞 الدعم

لأي استفسارات أو مشاكل، يرجى فتح Issue على GitHub.

---

**صُنع بـ ❤️ باستخدام Bootstrap 5.3.2**