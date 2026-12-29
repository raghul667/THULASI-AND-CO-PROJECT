# THULASI AND CO – House Construction Material Management Platform

## Project Description

**THULASI AND CO – House Construction Material Management Platform** (configurable company profile, currently active as *Srii Thulasi Trader's*) is an integrated full-stack MERN (MongoDB, Express.js, React.js, Node.js) web application engineered to digitize house and civil construction material procurement, yard inventory control, supplier coordination, Bill of Quantities (BOQ) cost estimation, order/delivery tracking, tax invoice generation, and AI-guided material recommendations within a unified, role-protected platform.

---

## Main Objectives

1. Deliver separate, role-protected **Customer** and **Operations Admin** portals backed by JWT authentication and bcrypt password hashing.
2. Centralize real-time construction material catalog management (categories, pricing, discounts, scheduled offers, stock thresholds, and atomic stock adjustments).
3. Provide an integrated **Construction Cost Estimator & BOQ Engine** connected directly to live MongoDB catalog pricing with server-side recalculation and historical snapshots.
4. Automate end-to-end order lifecycle management—cart checkout, manual/verified payment reconciliation, delivery fleet assignment, single-restock cancellation workflows, partial/full refunds, audit logs, and GST invoices.
5. Offer an **AI Construction Assistant & Smart Material Recommender** grounded strictly in verified MongoDB catalog items, customer-owned BOQs/orders, and admin-configured construction FAQs, with a built-in fallback mode when no external LLM key is supplied.
6. Ensure enterprise readiness with input sanitization, security headers, rate limiting, code-split React lazy loading, PDF/Excel exports, and consolidated automated regression tests.

---

## Project Modules & Key Features

### 1. Authentication & Security Module
- Separate login flows for **Customer** (`/login`) and **Admin** (`/admin/login`) supporting Email or generated Account ID (`THC-ADM-0001` / `THC-CUS-XXXX`).
- Customer self-registration (`/register`), password strength checks, bcrypt hashing, JWT access tokens, Remember Me token lifetimes, rate limiters, single-use SHA-256 Forgot/Reset Password recovery, and centralized CORS origin validation (`backend/src/config/corsConfig.js`).

### 2. Customer Portal Modules (`/customer/*`)
- **Homepage & Live Catalog** (`/customer/home`, `/customer/products`, `/customer/products/:id`, `/customer/categories`): Category browsing, multi-criteria filtering, sorting, live stock availability, and scheduled discount offers.
- **Price Comparison** (`/customer/price-comparison`): Side-by-side comparison across listed construction materials.
- **Advanced Cost Estimator & BOQ** (`/customer/cost-estimator`): Project inputs (type, floors, area, quality tier), configurable material ratios, manual quantity editing, out-of-stock alternative matching, saved BOQs, PDF export, cart transfer, and quotation requests.
- **AI Construction Assistant & Smart Recommender** (`/customer/ai-assistant`): Context-aware construction Q&A, live catalog price/stock lookups, out-of-stock alternatives, BOQ explanations, indicative budget planner, conversation history, and reply feedback.
- **Cart, Orders, Delivery Tracking & Invoices** (`/customer/cart`, `/customer/orders`): Server-priced checkout, live timeline tracking, delivery person & dispatch references, cancellation requests, and downloadable/printable PDF invoices.
- **Quotations, Consultancy, Notifications & Profile** (`/customer/quotations`, `/customer/consultancy`, `/customer/notifications`, `/customer/profile`, `/customer/contact`, `/customer/about`).

### 3. Admin Console Modules (`/admin/*`)
- **Executive Analytics Dashboard** (`/admin/dashboard`): Live MongoDB KPIs and 6 interactive Recharts analytics visualizations.
- **Catalog, Inventory & Supply Chain**: Customer control (`/admin/users`), Products with image uploads (`/admin/products`), guarded Category deletion (`/admin/categories`), Price & Offer History (`/admin/pricing`), atomic Stock adjustments (`/admin/stock`), and Supplier management (`/admin/suppliers`).
- **Operations & Financials**: Order workflow transitions & notes (`/admin/orders`), Fleet & Proof-of-Delivery (`/admin/deliveries`), Payment & Refund verification (`/admin/payments`), Customer Enquiries (`/admin/enquiries`), Quotation PDFs (`/admin/quotations`), BOQ inspection & conversion (`/admin/boqs`), and Consultancy scheduling (`/admin/consultancy`).
- **Intelligence, Reporting & Governance**: 9 MongoDB report generators with PDF/Excel export (`/admin/reports`), FAQ & AI Assistant config + anonymized analytics (`/admin/chatbot`), Company/Tax/Estimation Settings (`/admin/settings`).

---

## Technologies Used

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, React Router DOM 6, Tailwind CSS 3 |
| **UI & Charts** | Lucide React icons, Recharts (code-split) |
| **Document Export** | `jspdf`, `jspdf-autotable`, `xlsx` (dynamically imported on demand) |
| **Backend** | Node.js (ESM), Express.js 4, `express-rate-limit`, `multer`, `nodemailer`, `cors` |
| **Database** | MongoDB + Mongoose 8 ODM |
| **Security** | JWT (`jsonwebtoken`), `bcryptjs`, SHA-256 single-use reset tokens, NoSQL input sanitization |

---

## System Architecture

```text
┌────────────────────────────┐      HTTP /api + /uploads      ┌─────────────────────────────────┐
│ React 18 + Vite Frontend   │ ─────────────────────────────▶ │ Express.js REST API (:5000)     │
│ • Public, Customer & Admin │        (Vite Dev Proxy)        │ • Security Headers & CORS       │
│ • React.lazy Route Splits  │                                │ • Mongo Operator Sanitizer      │
│ • Dynamic PDF/XLSX Chunks  │ ◀───────────────────────────── │ • Rate Limiters & JWT RBAC      │
└────────────────────────────┘        JSON & Media Streams    └────────────────┬────────────────┘
                                                                               │ Mongoose ODM
                                                                               ▼
                                                              ┌─────────────────────────────────┐
                                                              │ MongoDB (127.0.0.1:27017)       │
                                                              │ thulasy_construction_db         │
                                                              │ • 16 Schemas & Atomic Counters  │
                                                              └─────────────────────────────────┘
```

---

## Folder Structure

```text
main_project_1/
├── package.json                      # Root scripts (dev, seed, build, health, audit:db, test)
├── README.md                         # Project overview & quickstart
├── docs/                             # Comprehensive technical, API, DB & testing documentation
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_DOCUMENTATION.md
│   ├── PROJECT_SETUP.md
│   └── TESTING_REPORT.md
├── tests/                            # Consolidated test runner & end-to-end suites
│   ├── runAllTests.mjs
│   └── suites/
│       ├── prompt2_auth.mjs
│       ├── prompt3_admin.mjs
│       ├── prompt4_customer.mjs
│       ├── prompt5_boq.mjs
│       ├── prompt6_orders.mjs
│       ├── prompt7_ai.mjs
│       └── prompt8_integration.mjs
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── scripts/healthCheck.mjs
│   ├── uploads/                      # Uploaded product, category & branding images
│   └── src/
│       ├── app.js, server.js
│       ├── config/                   # corsConfig.js, db.js, env.js
│       ├── controllers/              # Route handlers for Auth, Admin, Customer, BOQ, AI, Health
│       ├── middleware/               # authMiddleware, sanitizeMiddleware, rateLimiter, upload, error
│       ├── models/                   # 16 Mongoose models
│       ├── routes/                   # index, authRoutes, customerRoutes, aiRoutes, admin*Routes
│       ├── services/                 # aiAssistantService.js
│       └── utils/                    # estimationEngine, recommendationEngine, invoiceHelper, seed*, audit
└── frontend/
    ├── .env.example
    ├── index.html
    ├── vite.config.js                # Dev proxy & Rollup vendor chunk splitting
    └── src/
        ├── App.jsx                   # Code-split routes + ErrorBoundary + 404/403/500 pages
        ├── components/               # BrandLogo, common UI, ProtectedRoute, ErrorBoundary, sidebars
        ├── context/                  # AuthContext, CartContext, ToastContext
        ├── layouts/                  # PublicLayout, CustomerLayout, AdminLayout
        ├── pages/                    # public/, customer/, admin/ views
        ├── services/api.js           # Axios JWT client & network-error dispatcher
        └── utils/exportUtils.js      # Lazy-loaded PDF & Excel exporters + print escaper
```

---

## Database Overview

The platform uses MongoDB (`thulasy_construction_db`) with 16 indexed collections: `users`, `categories`, `suppliers`, `products`, `carts`, `orders`, `payments`, `quotations`, `boqs`, `enquiries`, `consultancies`, `notifications`, `pricehistories`, `stockmovements`, `chatbotconversations`, `faqs`, `companysettings`, `counters`, and `platformmetas`. Full field schemas and relationships are documented in [docs/DATABASE_DOCUMENTATION.md](./docs/DATABASE_DOCUMENTATION.md).

---

## Database Configuration & Setup Instructions (Environment Variables)

1. **Prerequisites**: Node.js `v18+`, npm, and MongoDB Community Server running locally on port `27017`.
2. **Install All Dependencies** (root, backend, and frontend):
   ```bash
   npm run install:all
   ```
   Or install separately:
   ```bash
   npm install
   cd backend && npm install
   cd ../frontend && npm install
   ```
3. **Configure Backend Environment Variables (`backend/.env`)**:
   Copy `backend/.env.example` to `backend/.env` and set your local secrets (never commit `.env` files to Git):
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://127.0.0.1:27017/thulasy_construction_db
   JWT_SECRET=<your_long_random_jwt_secret>
   JWT_EXPIRES_IN=7d
   JWT_REMEMBER_EXPIRES_IN=30d
   PASSWORD_RESET_EXPIRES_MINUTES=30
   CLIENT_URL=http://localhost:5173
   FRONTEND_URL=http://localhost:5173
   CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
   API_BASE_URL=http://localhost:5000/api
   # Optional: SMTP_* for password recovery emails; LLM_API_KEY / GEMINI_API_KEY for external LLM
   ```
4. **Configure Frontend Environment Variables (`frontend/.env`)**:
   Copy `frontend/.env.example` to `frontend/.env`:
   ```env
   VITE_API_BASE_URL=/api
   VITE_APP_NAME=Srii Thulasi Trader's
   ```

See [docs/PROJECT_SETUP.md](./docs/PROJECT_SETUP.md) for detailed VS Code and Windows setup instructions.

---

## How to Run the Project Locally & Seed MongoDB

1. Ensure the MongoDB service is active on `127.0.0.1:27017`.
2. **Seed Demo & Starter Data (Idempotent)**:
   ```bash
   npm run seed
   ```
   - Provisions starter accounts (`THC-ADM-0001` at `admin@thulasyandco.com`, `THC-CUS-0001` at `customer@thulasyandco.com`), 10 construction material categories, 4 suppliers, 12 products, FAQs, and sample operational records without overwriting existing passwords on repeat runs.
   - Review `backend/src/utils/seedFoundation.js` locally for initial starter passwords during evaluation, and change passwords via Settings / Profile before any shared deployment.
3. **Start Backend & Frontend Together (Recommended)**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000/api`
4. **Or Run Separately**:
   - Backend only: `npm run dev:backend`
   - Frontend only: `npm run dev:frontend`

---

## API Overview

Base URL: `/api` (proxied automatically from Vite `http://localhost:5173/api`).

- `/api/health` & `/api/health/verify` — Server telemetry & MongoDB connectivity
- `/api/catalog/*` — Live public products, category filtering, offers, company info & contact form
- `/api/auth/*` — Separate Customer/Admin logins, Customer registration, Forgot/Reset password
- `/api/customer/*` — Protected Customer profile, cart, checkout, orders, invoices, BOQs, quotations, consultancy, notifications
- `/api/ai/*` — Protected AI Construction Assistant chat, recommendations, budget estimates, feedback
- `/api/admin/*` — Protected Admin analytics dashboard, CRUD modules, payments, refunds, deliveries, reports, chatbot/AI settings

Full endpoint tables are documented in [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md).

---

## Testing & Verification Commands

```bash
# Build optimized production frontend bundle
npm run build

# Run MongoDB connectivity & collection integrity health check
npm run health

# Run full consolidated integration & regression suite (Prompts 2–8)
npm test
```

See [docs/TESTING_REPORT.md](./docs/TESTING_REPORT.md) for verified execution results.

---

## Known Limitations

1. **Payment Workflow**: When no third-party payment gateway keys are configured, checkout and payment records operate under a clearly labelled **Manual / Demo Settlement Workflow** where only verified admin updates transition payment status to `Successful`.
2. **AI Assistant Mode**: Without an external LLM API key (`LLM_API_KEY`, `GEMINI_API_KEY`, or `OPENAI_API_KEY`) configured in `backend/.env`, the AI assistant operates in its grounded **Catalog & FAQ Fallback Mode**.
3. **Cost Estimation Disclaimer**: All BOQ estimates and AI budget breakdowns use configurable material ratios and live catalog prices for indicative budgeting only; they do not replace certified structural engineering drawings.
4. **Browser Automation Environment**: Automated live Chrome DevTools viewport rendering was unavailable in the test environment due to missing `DevToolsActivePort`; manual visual inspection in Chrome/Edge at mobile and desktop sizes is recommended during final live demo walkthroughs.
