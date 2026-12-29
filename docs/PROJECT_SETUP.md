# PROJECT SETUP & VS CODE RUN GUIDE

**Srii Thulasi Trader's – Construction Materials Management Platform**

---

## 1. Prerequisites

- **Node.js**: Version 18 or higher (`node -v`)
- **npm**: Included with Node.js (`npm -v`)
- **MongoDB**: Local MongoDB Community Server running on `127.0.0.1:27017` (or a valid `MONGODB_URI`)
- **VS Code**: Recommended workspace editor

---

## 2. Step-by-Step Setup in VS Code

### Step 1: Open Project Folder
Open `main_project_1/` in VS Code (`File -> Open Folder...`).

### Step 2: Install Dependencies
Open the integrated terminal (`Ctrl + \``) at the workspace root and install root, backend, and frontend dependencies:

```bash
npm run install:all
```

### Step 3: Configure Environment Files

Copy `.env.example` templates if `.env` files are not already present:

1. **`backend/.env`**:
   - Set `PORT=5000`
   - Set `NODE_ENV=development`
   - Set `MONGODB_URI=mongodb://127.0.0.1:27017/thulasy_construction_db`
   - Set a strong random `JWT_SECRET` value
   - Set `CLIENT_URL=http://localhost:5173`
   - Optional: configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` for live recovery emails (if omitted in development, recovery generates a clearly marked dev reset link)
   - Optional: configure `LLM_API_KEY` (or `GEMINI_API_KEY` / `OPENAI_API_KEY`) and `AI_MODEL` for live external LLM generation (if omitted, the AI Assistant safely runs in grounded **Catalog & FAQ Fallback Mode**)

2. **`frontend/.env`**:
   - Set `VITE_API_BASE_URL=/api`
   - Set `VITE_APP_NAME=Srii Thulasi Trader's`

> **Security Reminder**: Never commit `.env` files or place backend API keys in `VITE_*` frontend variables.

### Step 4: Start MongoDB Service
Verify MongoDB is active locally on `127.0.0.1:27017` (on Windows: verify **MongoDB Server (MongoDB)** service is Running).

### Step 5: Initialize Demo Data & Verify Health
Run the idempotent database seed & integrity check:

```bash
npm run seed
npm run health
```

`npm run seed` initializes starter accounts without resetting existing records or passwords:
- **Admin Portal Login (`/admin/login`)**: Admin ID `THC-ADM-0001` (`admin@thulasyandco.com`)
- **Customer Portal Login (`/login`)**: Customer ID `THC-CUS-0001` (`customer@thulasyandco.com`)
- Refer directly to your local `backend/src/utils/seedFoundation.js` when first testing locally, and update passwords inside Settings / Profile immediately for any non-local environment.

### Step 6: Start Frontend & Backend
```bash
npm run dev
```
- Web Application: `http://localhost:5173`
- API Health Check: `http://localhost:5000/api/health`

### Step 7: Production Build & Full Verification Suite
```bash
npm run build
npm test
```
