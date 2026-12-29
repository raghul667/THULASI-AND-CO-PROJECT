# 🏗️ THULASI AND CO
## House Construction Material Management Platform

> *Smart Material Procurement, Live Yard Pricing, BOQ Cost Estimation & End-to-End Order Fulfillment for Modern Residential and Civil Construction.*

![MERN Stack](https://img.shields.io/badge/Stack-MongoDB%20%7C%20Express%20%7C%20React%20%7C%20Node.js-263238?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite%206%20%2B%20Tailwind%20CSS%203-B58A4A?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-Express%204%20%2B%20Mongoose%208-315B50?style=flat-square)
![Security](https://img.shields.io/badge/Auth-JWT%20%2B%20bcrypt%20%2B%20RBAC-263238?style=flat-square)
![Testing](https://img.shields.io/badge/Integration%20Tests-7%2F7%20Suites%20Passing-315B50?style=flat-square)

---

## 📋 Table of Contents

- [Project Overview](#-project-overview)
- [Project Objectives](#-project-objectives)
- [Technologies Used](#-technologies-used)
- [System Architecture](#-system-architecture)
- [System Modules](#-system-modules)
- [Key Features](#-key-features)
- [Project Folder Structure](#-project-folder-structure)
- [Installation and Setup](#-installation-and-setup)
- [Environment Configuration](#-environment-configuration)
- [API Overview & Testing](#-api-overview--testing)
- [Screenshots](#-screenshots)
- [Future Enhancements](#-future-enhancements)
- [Conclusion](#-conclusion)

---

## 🌐 Project Overview

**THULASI AND CO – House Construction Material Management Platform** (configurable organization profile via Admin Settings, currently configured as *Srii Thulasi Trader's*) is a full-stack web platform engineered with the MERN stack to modernize how building materials are sourced, estimated, quoted, stocked, and delivered.

Traditional house construction procurement suffers from fragmented price inquiries, manual quantity guesswork, unverified stock availability, and disconnected billing spreadsheets. This platform unifies buyers and supply-yard operations inside one role-protected system:

- **For Customers (Homeowners, Builders & Civil Contractors):** Browse verified materials across core construction categories with live yard pricing, compare products side by side, generate approximate sq.ft.-based Bill of Quantities (BOQ) cost estimates, request formal quotations, manage a stock-validated shopping cart, track deliveries step by step, download PDF tax invoices, book technical consultancy, and consult an integrated **AI Construction Assistant**.
- **For Administrators & Material Suppliers:** Operate a centralized command dashboard backed by real-time MongoDB analytics (`6` Recharts visualizations), enforce duplicate-free catalog SKU creation, control pricing and time-limited offers with historical tracking, execute atomic inventory adjustments with audit trails, coordinate suppliers and fleet dispatch (`THC-DEL`), verify payments and refunds safely, inspect customer BOQs, and export operational reports to PDF and Excel.

---

## 🎯 Project Objectives

1. **Simplify Construction Material Purchasing:** Deliver a responsive storefront and authenticated customer catalog with category navigation, price/discount/stock filtering, and stock-clamped cart checkout.
2. **Manage Inventory, Suppliers & Pricing Accurately:** Maintain normalized SKU records, supplier associations, configurable minimum reorder thresholds (`In Stock` / `Low Stock` / `Out of Stock`), atomic stock movements, and price history logs.
3. **Provide Construction Cost Estimation & BOQ Generation:** Calculate approximate material quantities (cement, steel, bricks, sand, aggregates, paint, tiles, plumbing, electrical) based on built-up area, floors, quality tier (`Basic` / `Standard` / `Premium`), and live backend catalog prices.
4. **Automate Quotations, Orders, Deliveries & Billing:** Handle end-to-end BOQ-to-Quotation conversions, validated order workflows, dispatch assignment with delivery reference numbers, single-restock cancellation safeguards, payment verification, and server-validated GST invoices.
5. **Offer Grounded AI Material Guidance:** Provide conversational Q&A, material recommendations, out-of-stock alternatives, and indicative budget planning backed strictly by real MongoDB catalog records—without fabricating prices or inventory counts.

---

## 🛠️ Technologies Used

### Technology Stack Table

| Layer | Technologies & Libraries (Verified from `package.json`) | Purpose in Platform |
| :--- | :--- | :--- |
| **Frontend UI** | `React 18` (`^18.3.1`), `React Router DOM 6` (`^6.28.2`) | Component architecture, protected role routes, lazy-loaded code-split pages |
| **Build & Styling** | `Vite 6` (`^6.0.11`), `Tailwind CSS 3` (`^3.4.17`), `PostCSS`, `Autoprefixer`, `Lucide React` (`^0.475.0`) | Fast HMR bundling, Rollup vendor chunking, responsive Luxury Charcoal theme & UI icons |
| **Charts & Exports** | `Recharts` (`^2.15.4`), `jsPDF` (`^4.2.1`), `jsPDF-AutoTable` (`^5.0.9`), `xlsx` (`^0.18.5`) | Interactive admin analytics charts, on-demand PDF invoices/BOQs/quotations & Excel exports |
| **HTTP Client** | `Axios` (`^1.7.9`) | Centralized `/api` request client, JWT header injection, normalized error handling |
| **Backend API** | `Node.js` (ESM), `Express.js 4` (`^4.21.2`), `CORS` (`^2.8.5`), `express-rate-limit` (`^8.7.6`) | REST API routing, centralized CORS origin validation, auth/AI brute-force rate limiting |
| **Security & Upload** | `jsonwebtoken` (`^9.0.2`), `bcryptjs` (`^2.4.3`), `multer` (`^2.5.0`), custom NoSQL sanitizer | Stateless JWT RBAC, bcrypt password hashing, SHA-256 reset tokens, safe local media uploads |
| **Email & Tooling** | `nodemailer` (`^10.6.6`), `morgan` (`^1.10.0`), `dotenv` (`^16.4.7`), `nodemon` (`^3.1.9`), `concurrently` (`^9.1.2`) | SMTP/dev-mode password recovery emails, logging, env config, parallel local development |
| **Database** | `MongoDB`, `Mongoose 8` (`^8.9.5`) | Document persistence across `19` schemas and atomic `Counter` ID sequences |

---

## 🏛️ System Architecture

```text
┌─────────────────────────────────────┐       /api & /uploads        ┌──────────────────────────────────────────┐
│  React 18 + Vite 6 Frontend         │ ───────────────────────────▶ │  Express.js 4 REST Server (:5000)        │
│  • Public, Customer & Admin Portals │   (Vite Proxy / CORS Origin) │  • Centralized CORS (`corsConfig.js`)      │
│  • React.lazy Code-Split Routes     │                              │  • Security Headers & Operator Sanitizer   │
│  • Centralized Axios Client + JWT   │ ◀─────────────────────────── │  • Auth / AI Rate Limiters & JWT RBAC      │
└─────────────────────────────────────┘     JSON Payloads & Media    └────────────────────┬─────────────────────┘
                                                                                          │
                                                     ┌────────────────────────────────────┼────────────────────────────────────┐
                                                     ▼                                    ▼                                    ▼
                                      ┌────────────────────────────┐      ┌────────────────────────────┐      ┌────────────────────────────┐
                                      │  Controllers & Engines     │      │  AI & RecommendationLayer  │      │  MongoDB (Mongoose 8 ODM)  │
                                      │  • Auth / Customer / Admin │      │  • aiAssistantService.js   │      │  • 19 Collections          │
                                      │  • estimationEngine.js     │      │  • recommendationEngine.js │      │  • Atomic Stock & Counters │
                                      │  • invoiceHelper.js        │      │  • Live Catalog + FAQ Mode │      │  • Integrity Audit Utils   │
                                      └────────────────────────────┘      └────────────────────────────┘      └────────────────────────────┘
```

---

## 🧩 System Modules

| Module | Description & Key Implementation Files |
| :--- | :--- |
| **1. Admin Module** | Executive KPI summary and 6 Recharts graphs (`/admin/dashboard`), customer search & status control (`Active` / `Inactive` / `Blocked` without password exposure), 9 downloadable reports, company/tax/estimation settings, enquiries, consultancy management, and diagnostics (`AdminDashboardPage.jsx`, `AdminUsersPage.jsx`, `AdminReportsPage.jsx`, `AdminSettingsPage.jsx`). |
| **2. Customer Module** | Dedicated customer registration (`THC-CUS-XXXX` auto-ID), portal login (`/login`) with Remember Me, storefront homepage (`/customer/home`), profile & password management, shopping cart (`/customer/cart`), side-by-side price comparison (`/customer/price-comparison`), consultancy booking, contact enquiries, and notification bell (`CustomerDashboardPage.jsx`, `CustomerProfilePage.jsx`, `CustomerCartPage.jsx`). |
| **3. Product Management** | Full product CRUD (`THC-PRD-XXXX`), local product photo uploads via Multer, duplicate name/SKU guard (`productDuplicateAudit.js`, HTTP `409`), customer multi-filter catalog & related product detail views (`adminProductController.js`, `AdminProductsPage.jsx`, `CustomerProductsPage.jsx`, `CustomerProductDetailPage.jsx`). |
| **4. Category Management** | Manage 10+ construction categories (`Cement`, `Steel`, `Bricks`, `Sand`, `Aggregates`, `Tiles`, `Paint`, `Plumbing`, `Electrical`, `Roofing`) with image uploads and guarded deletion blocking removal unless products are reassigned (`adminCategoryController.js`, `AdminCategoriesPage.jsx`, `CustomerCategoriesPage.jsx`). |
| **5. Stock Management** | Real-time stock status computation (`In Stock`, `Low Stock`, `Out of Stock`), manual add/reduce/set adjustments, movement history audit trail (`StockMovement`), and atomic inventory updates tied to order fulfillment and single-restock cancellations (`adminStockController.js`, `AdminStockPage.jsx`). |
| **6. Supplier Management** | Manage material supplier profiles (`SUP` records), contact addresses, supplied categories, active/inactive statuses, and associate catalog products (`adminSupplierController.js`, `AdminSuppliersPage.jsx`, `Supplier.js`). |
| **7. Order, Delivery & Payment Management** | Validated status pipeline (`Pending` → `Confirmed` → `Processing` → `Ready for Dispatch` → `Shipped` → `Delivered` / `Cancelled`), fleet assignment & proof-of-delivery tracking (`THC-DEL`), manual/demo payment settlement verification, duplicate-safe refunds, cancellation review, and PDF tax invoice generation (`adminOrderController.js`, `adminPaymentController.js`, `invoiceHelper.js`, `CustomerOrdersPage.jsx`). |
| **8. Quotation Management** | Customer quotation requests, itemized unit pricing, additional charges, validity dates, status workflow (`Pending`, `Prepared`, `Sent`, `Accepted`, `Rejected`, `Expired`), customer accept/reject responses, and formatted PDF downloads (`adminQuotationController.js`, `AdminQuotationsPage.jsx`, `CustomerQuotationsPage.jsx`). |
| **9. BOQ and Cost Estimation** | Project parameter inputs, admin-configurable estimation ratios & tax/delivery thresholds, editable quantities, out-of-stock alternative product pairing, historical price snapshot retention on saved BOQs, BOQ-to-Quotation conversion, cart transfer, and PDF BOQ export (`boqController.js`, `estimationEngine.js`, `CustomerCostEstimatorPage.jsx`, `AdminBoqsPage.jsx`). |
| **10. AI Assistant / Chatbot** | Role-protected customer construction advisor (`/customer/ai-assistant`) with conversation persistence, live catalog search & active discount grounding, smart material recommendations (`recommendationEngine.js`), BOQ explanations, 9-category indicative budget planner, prompt-injection guards, customer feedback (`Helpful` / `Not Helpful`), admin FAQ/settings management, and Catalog/FAQ fallback mode when no LLM API key is set (`aiAssistantController.js`, `aiAssistantService.js`, `adminChatbotController.js`). |

---

## ✨ Key Features

- **Role-Based Security & Recovery:** Separate `/login` and `/admin/login` portals, JWT verification, bcrypt password hashing, role isolation (`403` on unauthorized admin routes), rate limiting on login/reset/AI endpoints, NoSQL injection sanitization, and single-use SHA-256 Forgot/Reset Password flows.
- **Server-Side Integrity & Atomic Safeguards:** Checkout totals, BOQ calculations, and invoice amounts are always recalculated and verified on the backend; orders prevent overselling, duplicate stock deduction/restoration, and duplicate payment refunds.
- **Live Pricing & Offer Synchronization:** Price updates, scheduled discounts, and expired offer cleanup in Admin Pricing (`PriceHistory`) automatically reflect in Customer Catalog, Price Comparison, Cart, and newly generated BOQs while preserving historical prices on previously saved BOQs.
- **Document & Analytics Reporting:** One-click PDF exports (BOQs, Quotations, Invoices, Admin Summary Reports), print views, and `.xlsx` Excel exports loaded dynamically via code splitting.
- **Consolidated Verification Suite:** Built-in root test runner (`npm test`) executing `7` automated end-to-end suites covering authentication, admin CRUD, customer live sync, BOQ engine, order/payment/delivery/invoice lifecycle, AI assistant isolation, and security/database integrity checks.

---

## 📁 Project Folder Structure

```text
sample-repository/
├── .gitignore                          # Excludes node_modules, dist, .env*, backups, logs & cache
├── package.json                        # Root scripts (dev, seed, build, health, audit:db, test)
├── package-lock.json
├── README.md
├── docs/                               # Project technical documentation
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_DOCUMENTATION.md
│   ├── PROJECT_SETUP.md
│   └── TESTING_REPORT.md
├── tests/                              # Consolidated integration & regression test suite
│   ├── runAllTests.mjs                 # Executes all Prompt 2–8 suites sequentially
│   └── suites/
│       ├── prompt2_auth.mjs
│       ├── prompt3_admin.mjs
│       ├── prompt4_customer.mjs
│       ├── prompt5_boq.mjs
│       ├── prompt6_orders.mjs
│       ├── prompt7_ai.mjs
│       └── prompt8_integration.mjs
├── backend/
│   ├── .env.example                    # Backend environment template (no credentials committed)
│   ├── package.json
│   ├── package-lock.json
│   ├── scripts/
│   │   └── healthCheck.mjs             # Database connectivity & collection health script
│   ├── uploads/                        # Catalog media assets
│   │   ├── categories/                 # Category thumbnails (thc-cat-0001.jpg .. 0010.jpg)
│   │   └── products/                   # Product photography (thc-prd-0001.jpg .. 0012.jpg)
│   └── src/
│       ├── app.js                      # Express pipeline: CORS, security headers, sanitizer, routes
│       ├── server.js                   # MongoDB startup, idempotent starter seed & graceful shutdown
│       ├── config/                     # corsConfig.js, db.js, env.js
│       ├── controllers/                # 20 route controllers (Auth, Customer, BOQ, AI, Admin CRUD)
│       ├── middleware/                 # authMiddleware, errorMiddleware, rateLimiter, sanitize, upload
│       ├── models/                     # 19 Mongoose models (User, Product, Order, BOQ, Payment, etc.)
│       ├── routes/                     # index, authRoutes, customerRoutes, aiRoutes, admin*Routes
│       ├── services/                   # aiAssistantService.js
│       └── utils/                      # estimationEngine, recommendationEngine, invoiceHelper, seeds, audit
└── frontend/
    ├── .env.example                    # Frontend environment template
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── postcss.config.js
    ├── tailwind.config.js              # Luxury Charcoal palette tokens & responsive typography
    ├── vite.config.js                  # Dev proxy (/api, /uploads -> :5000) & Rollup chunk splitting
    ├── public/
    │   └── images/
    │       └── hero-materials-banner.jpg
    └── src/
        ├── App.jsx                     # Code-split routes, ErrorBoundary & 404/403/500 pages
        ├── index.css                   # Centralized CSS variables & base styles
        ├── main.jsx
        ├── components/                 # brand/, common/, customer/, navigation/
        ├── context/                    # AuthContext.jsx, CartContext.jsx, ToastContext.jsx
        ├── layouts/                    # PublicLayout.jsx, CustomerLayout.jsx, AdminLayout.jsx
        ├── pages/                      # public/, customer/ (17 pages), admin/ (18 pages)
        ├── services/
        │   └── api.js                  # Centralized Axios client, token storage & API wrappers
        └── utils/
            └── exportUtils.js          # Dynamic jsPDF / AutoTable / XLSX exporters & print helper
```

---

## ⚙️ Installation and Setup

### Prerequisites
- **Node.js** `v18+` (includes `npm`)
- **MongoDB Community Server** installed and running locally on `127.0.0.1:27017`
- **Git**

### Step 1: Clone the Repository
```bash
git clone https://github.com/raghul667/sample-repository.git
cd sample-repository
```

### Step 2: Install Dependencies
Install root, backend, and frontend dependencies in one command:
```bash
npm run install:all
```
Or install each workspace individually:
```bash
npm install
cd backend && npm install
cd ../frontend && npm install
```

### Step 3: Seed Initial Catalog & Starter Accounts
After creating your environment files (see [Environment Configuration](#-environment-configuration) below), initialize starter categories, suppliers, products, FAQs, and starter accounts:
```bash
npm run seed
```
> **Note:** Check `backend/src/utils/seedFoundation.js` locally for the starter development email/IDs and rotate starter passwords after initial evaluation before deploying to any shared environment.

### Step 4: Run the Application Locally
Start both the Express API (`:5000`) and React Vite frontend (`:5173`) concurrently:
```bash
npm run dev
```
Or launch them in separate terminals:
```bash
# Terminal 1 – Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 – Frontend Client (http://localhost:5173)
npm run dev:frontend
```

---

## 🔐 Environment Configuration

Create `backend/.env` and `frontend/.env` by copying their `.env.example` templates. **Never commit `.env` files or real credentials to Git.**

### Backend Configuration (`backend/.env`)
Copy from `backend/.env.example`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/thulasy_construction_db

# Replace with a strong random secret in local/production setups
JWT_SECRET=<your_long_random_jwt_secret>
JWT_EXPIRES_IN=7d
JWT_REMEMBER_EXPIRES_IN=30d
PASSWORD_RESET_EXPIRES_MINUTES=30

# Trusted frontend origins (comma-separated for CORS_ORIGIN)
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
API_BASE_URL=http://localhost:5000/api

# Optional SMTP settings (leave blank in development to use built-in dev reset link preview)
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM="THULASI AND CO Security" <no-reply@example.com>

# Optional LLM credentials (leave unset to run in grounded Catalog & FAQ Fallback Mode)
# LLM_API_KEY=<your_llm_api_key>
# GEMINI_API_KEY=<your_gemini_api_key>
# OPENAI_API_KEY=<your_openai_api_key>
```

### Frontend Configuration (`frontend/.env`)
Copy from `frontend/.env.example`:
```env
# Relative /api uses Vite dev proxy to http://127.0.0.1:5000; set full API URL for separate hosting
VITE_API_BASE_URL=/api
VITE_APP_NAME=Srii Thulasi Trader's
```

---

## 🚦 API Overview & Testing

Base route: `/api` (documented in detail inside [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) and [docs/DATABASE_DOCUMENTATION.md](./docs/DATABASE_DOCUMENTATION.md)).

- `/api/health`, `/api/health/verify` — Server & MongoDB connectivity telemetry
- `/api/auth/*` — Separate Customer & Admin authentication, registration, profile overview, and password reset
- `/api/catalog/*` — Live products, filters, category counts, public company details, contact enquiries
- `/api/customer/*` — Cart, checkout, orders, invoices, BOQs, quotations, consultancy, notifications
- `/api/ai/*` — Conversational AI assistant, smart recommendations, budget planner, feedback
- `/api/admin/*` — Role-protected admin analytics, catalog, pricing, stock, suppliers, orders, deliveries, payments, reports, chatbot/AI config, and settings

### Verification Commands
```bash
# Build frontend production bundle (with route-level code splitting)
npm run build

# Verify MongoDB connectivity & collection audit checks
npm run health
npm run audit:db

# Run all 7 automated integration & security suites
npm test
```

See [docs/TESTING_REPORT.md](./docs/TESTING_REPORT.md) and [docs/PROJECT_SETUP.md](./docs/PROJECT_SETUP.md) for detailed test summaries and setup guides.

---

## 📸 Screenshots

> Application screenshots can be placed in a local `docs/screenshots/` folder and linked cleanly in this table as they are captured during live demo walkthroughs.

| Screen / Module | Target Route | Status |
| :--- | :--- | :--- |
| Public Homepage & Categories | `/` | `Pending capture` |
| Customer Portal & Catalog | `/customer/home`, `/customer/products` | `Pending capture` |
| BOQ & Cost Estimator + PDF | `/customer/cost-estimator` | `Pending capture` |
| AI Construction Assistant | `/customer/ai-assistant` | `Pending capture` |
| Orders, Tracking & Invoice PDF | `/customer/orders` | `Pending capture` |
| Admin Analytics Dashboard | `/admin/dashboard` | `Pending capture` |
| Admin Orders, Delivery & Payments | `/admin/orders`, `/admin/deliveries`, `/admin/payments` | `Pending capture` |

---

## 🚀 Future Enhancements

- **Live Payment Gateway Webhooks:** Integrate signature-verified payment gateways (e.g., Razorpay or Stripe) alongside the existing admin-verified manual settlement workflow.
- **Automated SMS / WhatsApp Notifications:** Trigger instant order dispatch, quotation approval, and low-stock alerts via messaging webhooks.
- **Real-Time Fleet GPS Tracking:** Extend delivery records (`THC-DEL`) with live vehicle location milestones and WebSocket customer timeline updates.
- **GST E-Invoicing & Multi-Warehouse Transfers:** Support GST portal e-Way Bill export and stock transfers across multiple regional supply yards.
- **CAD / Structural Drawing BOQ Import:** Allow builders to upload project quantity sheets for automatic SKU mapping against live yard inventory.

---

## 🏁 Conclusion

**THULASI AND CO – House Construction Material Management Platform** demonstrates a complete, security-hardened MERN architecture unifying customer self-service, transparent BOQ budgeting, AI-assisted material discovery, and warehouse operations in one maintainable platform. Designed with strict server-side pricing validation, atomic stock control, role-based JWT governance, and automated end-to-end test coverage, the codebase provides a dependable foundation for both academic evaluation and production-scale construction supply workflows.
