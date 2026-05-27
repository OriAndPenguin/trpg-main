# TRPG Web

AI(LLM)가 게임 마스터 역할을 하는 한국어 TRPG(테이블탑 RPG) 웹앱입니다.
Node.js + Express + MongoDB + Google OAuth 기반이며, 채팅/이미지 생성에는 순천향대 AI Hub(팩트챗 클라우드) 게이트웨이를 사용합니다.

## 설치 방법

```bash
git clone <repo-url>
cd trpg-main
npm install
```

## 환경변수 설정

루트에 `.env` 파일을 만들고 `.env.example`을 참고해 값을 채워주세요.

| 변수 | 설명 |
|---|---|
| `MONGODB_URI` | MongoDB 연결 문자열 |
| `SESSION_SECRET` | express-session 암호화 키 |
| `GOOGLE_CLIENT_ID` | Google OAuth 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 클라이언트 시크릿 |
| `SCH_AIHUB_API_KEY` | 채팅용 LLM API Key (팩트챗) |
| `OPENAI_API_KEY` | 이미지 생성용 API Key (팩트챗) |
| `PORT` | (선택) 서버 포트, 기본 8080 |

## MongoDB 연결 방식 선택

이 프로젝트는 Mongoose 기반이므로, MongoDB wire protocol을 따르는 **어떤 백엔드든** `MONGODB_URI`만 바꾸면 동작합니다. 아래 3가지 중 하나를 선택하세요.

> ⚠️ `MONGODB_URI`가 설정되어 있지 않으면 서버는 즉시 종료됩니다. localhost로 자동 fallback 하지 않습니다.

### 옵션 A. MongoDB Atlas (권장 — 클라우드)

1. [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) 무료 클러스터 생성
2. Network Access에서 본인 IP 추가 (또는 개발용 `0.0.0.0/0`)
3. Database Access에서 사용자/비밀번호 생성
4. "Connect" → "Drivers" → 연결 문자열 복사
5. `.env`의 `MONGODB_URI`에 붙여넣기:
   ```
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/trpg?retryWrites=true&w=majority
   ```

### 옵션 B. 로컬 MongoDB

로컬에서 MongoDB 서버를 직접 띄우는 방식입니다.

**설치**
- Windows: [MongoDB Community Server](https://www.mongodb.com/try/download/community) 다운로드 후 설치 (서비스로 자동 실행됨)
- macOS: `brew tap mongodb/brew && brew install mongodb-community && brew services start mongodb-community`
- Docker (가장 간편):
  ```bash
  docker run -d --name trpg-mongo -p 27017:27017 mongo:7
  ```

**`.env` 설정**
```
MONGODB_URI=mongodb://127.0.0.1:27017/trpg
```

**확인**
```bash
# 연결되는지 빠르게 확인
mongosh mongodb://127.0.0.1:27017/trpg
```

### 옵션 C. 메모리 MongoDB (개발/테스트 전용)

`mongodb-memory-server` 패키지를 사용하면 실제 MongoDB 설치 없이 **프로세스 내부에서 임시 MongoDB를 띄울 수** 있습니다. 서버가 종료되면 데이터는 사라지므로 **테스트 용도로만** 사용하세요.

**설치**
```bash
npm install --save-dev mongodb-memory-server
```

**사용 (예: `scripts/start-with-memory-db.js`)**
```js
require('dotenv').config();
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
    const mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongod.getUri();
    require('../server.js'); // 환경변수 주입 후 서버 부팅
})();
```

```bash
node scripts/start-with-memory-db.js
```

이 모드에서는 `.env`의 `MONGODB_URI`가 메모리 서버 주소로 덮어쓰이므로, OAuth/세션/API Key 등 다른 환경변수만 채워두면 됩니다.

> 첫 실행 시 mongodb-memory-server가 MongoDB 바이너리를 다운로드(약 100MB)하므로 인터넷이 필요합니다.

---

## 실행 방법

```bash
npm start
```

접속: `http://localhost:8080`

Google OAuth Redirect URI는 Google Cloud Console에서 다음과 같이 등록해주세요:

```
http://localhost:8080/auth/google/callback
```

## 프로젝트 구조

```
trpg-main/
├── server.js              # 진입점
├── config/
│   ├── db.js              # MongoDB 연결
│   ├── passport.js        # Google OAuth 전략
│   └── openai.js          # LLM/이미지 클라이언트 설정
├── models/
│   ├── User.js
│   ├── Scenario.js
│   └── Message.js
├── routes/
│   ├── auth.js            # 로그인/로그아웃
│   ├── scenario.js        # 시나리오 CRUD
│   ├── chat.js            # AI 채팅 + 상태 파싱
│   ├── image.js           # 장면/초상화 이미지 생성
│   └── combat.js          # 장비 장착, 도감, 전투 팝업
├── public/                # 정적 파일
├── *.html                 # 프론트엔드 페이지
└── .env                   # (gitignored)
```

## 주요 페이지

| 경로 | 파일 | 설명 |
|---|---|---|
| `/` | `index.html` | 메인/로비 |
| `/create` | `create.html` | 시나리오 생성 (로그인 필요) |
| `/edit/:id` | `edit.html` | 시나리오 수정 |
| `/game/:id` | `game.html` | 게임 플레이 화면 |
| `/combat.html` | `combat.html` | 전투 팝업 |

## 주요 API

### 인증
- `GET /api/user` — 현재 로그인 유저 정보
- `GET /auth/google` — Google 로그인 시작
- `GET /auth/google/callback` — OAuth 콜백
- `GET /auth/logout` — 로그아웃

### 시나리오
- `GET /api/my-scenarios` — 내 시나리오 목록
- `GET /api/scenario/:id` — 시나리오 상세
- `POST /api/scenarios` — 시나리오 생성
- `PUT /api/scenarios/:id` — 시나리오 수정
- `DELETE /api/scenarios/:id` — 시나리오 삭제

### 채팅
- `GET /api/chat/:scenarioId` — 대화 로그 조회
- `POST /api/chat` — AI 응답 생성 (상태 갱신 포함)
- `DELETE /api/chat/:scenarioId` — 대화 및 상태 초기화

### 이미지
- `POST /api/generate-image` — 현재 장면 일러스트 생성
- `POST /api/generate-player-image` — 플레이어 초상화 생성
- `POST /api/chat/save-image` — 생성된 이미지 메시지로 저장

### 전투/장비
- `POST /api/scenario/:id/equip` — 장비 장착/해제
- `POST /api/scenario/:id/bestiary` — 도감에 몬스터 추가
- `GET /combat.html` — 전투 팝업창

## 기능 동작 확인 체크리스트

리팩토링 이후 기존 기능이 깨지지 않았는지 확인할 때 사용하세요.

### 기본
- [ ] `npm start` 시 콘솔에 "MongoDB 연결 성공", "서버 실행 중" 로그가 표시됨
- [ ] `http://localhost:8080/` 접속 시 `index.html`이 렌더링됨
- [ ] Google 로그인 → 로그인 후 `/`로 리다이렉트됨
- [ ] `/auth/logout` 접속 시 세션이 끊기고 메인으로 이동

### 시나리오
- [ ] `/create`에서 새 시나리오 생성 가능
- [ ] 메인에서 "내 시나리오" 목록이 정상 표시됨
- [ ] `/edit/:id`에서 제목/세계관/캐릭터/외형/화풍 수정 후 저장됨
- [ ] 시나리오 삭제 시 연결된 메시지도 함께 삭제됨

### 게임 플레이
- [ ] `/game/:id` 접속 시 게임 화면이 뜸
- [ ] 첫 메시지 전송 시 AI 오프닝이 생성됨
- [ ] "공격", "조사" 등 키워드 입력 시 주사위(🎲) 판정이 표시됨
- [ ] AI 응답이 DB에 저장되며 새로고침 후에도 로그 유지됨
- [ ] 상태창(체력/금화/위치/인벤토리/장비/스킬/퀘스트/도감) 업데이트가 화면에 반영됨
- [ ] 대화 로그 초기화 시 상태가 기본값으로 리셋됨

### 이미지
- [ ] 장면 일러스트 생성 버튼 정상 동작
- [ ] 플레이어 초상화 생성 및 DB 저장(`playerImageUrl`) 정상 동작
- [ ] 생성된 이미지가 메시지 로그로 보관됨

### 전투/장비
- [ ] 드래그 앤 드롭으로 장비 장착/해제 시 인벤토리 수량이 정확히 증감
- [ ] 도감에 수동 몬스터 추가 가능
- [ ] AI가 `[전투시작: ...]` 태그를 보냈을 때 `combat.html` 팝업이 동작

## 보안 주의사항

- `.env`, `node_modules/`는 `.gitignore`에 등록되어 있으므로 절대 커밋하지 마세요.
- API Key/OAuth Secret은 코드에 직접 작성하지 말고 환경변수로만 주입합니다.
- 프로덕션 배포 시 `SESSION_SECRET`을 강력한 임의 문자열로 교체하세요.
