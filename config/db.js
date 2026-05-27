const mongoose = require('mongoose');

async function connectDB() {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI 환경변수가 설정되지 않았습니다.");
    }
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ MongoDB 연결 성공!");
}

module.exports = connectDB;
