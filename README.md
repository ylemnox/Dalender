# S.P.R.O.U.T. (Web App)

Life dashboard for subtle progress, micro-challenges, and reflection. Built as a cozy garden-themed web app with weekly email reports.

## Quick Start (EN)

1. Install dependencies: `npm install`
2. Configure Firebase Auth (see below).
3. Run the web app: `npm run dev`
4. Open the URL shown in the terminal (usually `http://localhost:5173`).

### Build & Preview

```
npm run build
npm run preview
```

### Server Base URL

Set the Worker URL in the app **Server settings** once deployed.

### Firebase Auth (Email Link)

1. Create a Firebase project.
2. Enable **Email/Password** sign-in (Email link works under this provider).
3. In **Authentication → Settings**, add your domains (e.g. `localhost`, `pages.dev`).
4. Copy config values into `.env` (see `.env.example`):

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
```

5. Update `wrangler.toml` with `FIREBASE_PROJECT_ID` and redeploy the Worker.

### Kakao AdFit (Optional, report download gate)

1. Create a Kakao AdFit media + ad unit.
2. Paste the unit ID and size into `src/web/adfitConfig.js`.
3. Restart `npm run dev` (or rebuild) to load the ad.

## 빠른 시작 (KO)

1. 의존성 설치: `npm install`
2. Firebase Auth 설정(아래 참고)
3. 웹 실행: `npm run dev`
4. 터미널에 출력되는 주소(보통 `http://localhost:5173`)로 접속합니다.

### 빌드 & 미리보기

```
npm run build
npm run preview
```

### 서버 주소 설정

배포한 Worker URL을 앱의 **서버 설정**에 입력하세요.

### Firebase Auth (이메일 링크)

1. Firebase 프로젝트 생성
2. **Email/Password** 로그인 활성화
3. **Authentication → Settings**에서 도메인 추가 (예: `localhost`, `pages.dev`)
4. `.env`에 아래 값 입력 (`.env.example` 참고):

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
```

5. `wrangler.toml`에 `FIREBASE_PROJECT_ID` 입력 후 Worker 재배포

## What’s Included

- Morning micro-challenge generator (AI-ready with fallback)
- Persona-based coaching tone
- One-line + emoji reflection flow
- Growth rings + radar chart visualization
- EN/KR toggle inside the UI
- React + Vite web setup
- Cloudflare Worker backend for weekly reports
- Firebase email-link login + report request flow

## Next Steps (Suggested)

- Replace the minimal utility styles with full Tailwind build.
- Add Firebase sync for multi-device support.
- Use embeddings + DALL·E generation for weekly growth rings.

## Weekly Report Backend (Cloudflare)

This setup keeps the OpenAI key on the server and generates weekly reports for download.

### 1) Set up Cloudflare Worker

1. Install Wrangler: `npm i -g wrangler`
2. Create a D1 DB: `wrangler d1 create sprout_db`
3. Update `wrangler.toml` with the new `database_id`
4. Apply schema: `wrangler d1 execute sprout_db --file server/worker/schema.sql`

### 2) Configure Secrets

```
wrangler secret put OPENAI_API_KEY
```

**Free testing with Groq**

For demo without OpenAI costs:

1. Set `AI_PROVIDER = "groq"` in `wrangler.toml`
2. Add Groq secret:

```
wrangler secret put GROQ_API_KEY
```

You can later switch back to OpenAI by changing `AI_PROVIDER = "openai"` and setting `OPENAI_API_KEY`.

### 3) Deploy

```
wrangler deploy
```

Copy the Worker URL into the app **Server settings**.
