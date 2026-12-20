# FinWise AI — AI-Powered Personal Finance Platform

**FinWise AI** is a personal finance web application designed for Indian users to manage expenses, investments (Mutual Funds & Stocks), financial goals, net worth, taxes, fixed deposits, and debt in one unified dashboard.

---

## Key Features

- **Expense & Budget Management**: Track daily expenses, manage category budgets, and monitor monthly spending trends.
- **Investment Tracking**: Search and track Indian Mutual Funds (via MFapi.in) and Stocks (via Yahoo Finance), manage watchlists and portfolio holdings, and view risk/volatility metrics.
- **Financial Goals**: Create goals, track progress, and calculate required monthly SIPs.
- **Net Worth Dashboard**: Track assets and liabilities with automatic inclusion of your investment portfolio.
- **AI Financial Advisor & Debt Planner**: Get personalized financial and debt-payoff strategies powered by Google Gemini AI.
- **Tax Planner & FD Optimizer**: Compare Old vs New Indian tax regimes (with capital gains) and compare Fixed Deposit rates.
- **Authentication**: Google Sign-In powered by Firebase Authentication.

---

## Tech Stack

- **Frontend (`finwiseai/`)**: React 19, Vite, Tailwind CSS, shadcn/ui (Radix UI), Recharts, Framer Motion, TanStack Query, Firebase Auth
- **Backend (`backend/`)**: Node.js, Express 5, MongoDB (Mongoose), Google Generative AI (`@google/generative-ai`)

---

## Project Structure

```text
finwiseai-1-main/
├── backend/              # Express + MongoDB REST API (Port 8000)
│   ├── models/           # Mongoose schemas
│   ├── routes/           # API routes (auth, expenses, budgets, market, goals, etc.)
│   ├── utils/            # Gemini AI helper with key rotation
│   ├── .env.example
│   └── server.js
├── finwiseai/            # React + Vite frontend (Port 5173)
│   ├── public/
│   ├── src/
│   ├── .env.example
│   └── vite.config.js
└── package.json          # Convenience root scripts
```

---

## How to Run Locally

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (local MongoDB or free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)
- **Firebase Project** with **Google Sign-In** enabled ([Firebase Console](https://console.firebase.google.com/))
- **Google Gemini API Key** ([Google AI Studio](https://aistudio.google.com/apikey)) for AI Advisor & AI Debt Advice

### 1. Install Dependencies
From the root folder:
```bash
npm run install:all
```
(Or run `npm install` separately inside `backend/` and `finwiseai/`.)

### 2. Configure Environment Variables

**Backend (`backend/.env`)** — copy from `backend/.env.example`:
```env
PORT=8000
MONGO_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
FRONTEND_URL=http://localhost:5173
```

**Frontend (`finwiseai/.env`)** — copy from `finwiseai/.env.example`:
```env
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
VITE_API_BASE_URL=http://localhost:8000
```

### 3. Start Backend & Frontend
Open two terminals in the project root:

**Terminal 1 (Backend):**
```bash
npm run dev:backend
```
Runs at `http://localhost:8000` (health check: `http://localhost:8000/health`).

**Terminal 2 (Frontend):**
```bash
npm run dev:frontend
```
Runs at `http://localhost:5173`.

---

## Disclaimer

FinWise AI is **not a registered financial advisor**. All insights and calculations are for **educational and informational purposes only**.
