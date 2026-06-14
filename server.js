const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const session = require('express-session');

const connectDB = require('./config/db');
const passport = require('./config/passport');

const authRoutes = require('./routes/auth');
const scenarioRoutes = require('./routes/scenario');
const chatRoutes = require('./routes/chat');
const imageRoutes = require('./routes/image');
const combatRoutes = require('./routes/combat');

const app = express();

// 배포 환경(프록시 뒤)에서 https·도메인 인식 → Google OAuth 콜백/쿠키 정상 동작
app.set('trust proxy', 1);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static('public'));
app.use(session({
    secret: process.env.SESSION_SECRET || 'trpg_secret',
    resave: false,
    saveUninitialized: false
}));
app.use(passport.initialize());
app.use(passport.session());

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/create', (req, res) => req.user ? res.sendFile(path.join(__dirname, 'create.html')) : res.redirect('/auth/google'));
app.get('/edit/:id', (req, res) => {
    if (!req.user) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'edit.html'));
});
app.get('/game/:id', (req, res) => req.user ? res.sendFile(path.join(__dirname, 'game.html')) : res.redirect('/auth/google'));

app.use(authRoutes);
app.use(scenarioRoutes);
app.use(chatRoutes);
app.use(imageRoutes);
app.use(combatRoutes);

const PORT = process.env.PORT || 8080;

(async () => {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log("-----------------------------------------");
            console.log(`서버 실행 중: http://localhost:${PORT}`);
            console.log("-----------------------------------------");
        });
    } catch (err) {
        console.error("❌ MongoDB 연결 실패:", err.message);
        process.exit(1);
    }
})();
