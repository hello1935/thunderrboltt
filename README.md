# EduHub AI

A full AI-powered educational platform built with React + Vite.

## Tech Stack

| What | Tech |
|---|---|
| Frontend | React 18 + Vite |
| User Database | Firebase Realtime Database |
| Session Storage | Browser localStorage |
| AI Features | Anthropic Claude API |

---

## Setup (5 minutes)

### 1. Install dependencies
```bash
npm install
```

### 2. Add your Anthropic API key
```bash
cp .env.example .env
```
Open `.env` and replace `sk-ant-your-key-here` with your real key from:  
👉 https://console.anthropic.com → API Keys → Create Key

### 3. Run the app
```bash
npm run dev
```
Open http://localhost:5173

---

## Firebase Setup (already configured)

The app uses this Firebase Realtime Database:
```
https://edhub-37ea8-default-rtdb.asia-southeast1.firebasedatabase.app
```

Make sure your Firebase database rules allow read/write (test mode):
```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```
Set this in: Firebase Console → Realtime Database → Rules

---

## Build for Production
```bash
npm run build
```
Output goes to `dist/` — deploy to Vercel, Netlify, or any static host.

**Note:** For production, set `VITE_ANTHROPIC_KEY` as an environment variable  
in your hosting platform, not in a committed `.env` file.

---

## Project Structure
```
eduhub/
├── src/
│   ├── main.jsx       # React entry point
│   └── App.jsx        # Entire app (components, pages, logic)
├── index.html         # HTML shell
├── vite.config.js     # Vite config
├── package.json
├── .env.example       # Copy to .env and add your API key
└── .gitignore
```
