# 🏗️ THULASI AND CO
## House Construction Material Management Platform

> *Smart Material Procurement, Live Yard Pricing, BOQ Cost Estimation & End-to-End Order Fulfillment for Modern Residential and Civil Construction.*

[![Repository](https://img.shields.io/badge/GitHub-THULASI--AND--CO--PROJECT-263238?style=flat-square&logo=github)](https://github.com/raghul667/THULASI-AND-CO-PROJECT)
![MERN Stack](https://img.shields.io/badge/Stack-MongoDB%20%7C%20Express%20%7C%20React%20%7C%20Node.js-315B50?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite%206%20%2B%20Tailwind%20CSS%203-B58A4A?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-Express%204%20%2B%20Mongoose%208-263238?style=flat-square)
![Security](https://img.shields.io/badge/Auth-JWT%20%2B%20bcrypt%20%2B%20RBAC-315B50?style=flat-square)
![Testing](https://img.shields.io/badge/Integration%20Tests-7%2F7%20Suites%20Passing-315B50?style=flat-square)

---

## 📋 Table of Contents

- [Project Overview](#-project-overview)
- [Project Objectives](#-project-objectives)
- [Technologies Used](#-technologies-used)
- [System Architecture](#-system-architecture)
- [System Modules](#-system-modules)
- [Key Features](#-key-features)
- [Screenshots](#-screenshots)
- [Project Folder Structure](#-project-folder-structure)
- [Installation and Setup](#-installation-and-setup)
- [Environment Configuration](#-environment-configuration)
- [API Overview & Testing](#-api-overview--testing)
- [Future Enhancements](#-future-enhancements)
- [Conclusion](#-conclusion)

---

## 🌐 Project Overview

**THULASI AND CO – House Construction Material Management Platform** (configurable business profile via Admin Settings, active storefront configured as *Srii Thulasi Trader's*) is a full-stack web application built with the MERN stack to modernize how residential and civil construction materials are discovered, estimated, quoted, stocked, and delivered.

Traditional building material procurement often relies on fragmented price quotes, manual Bill of Quantities (BOQ) spreadsheets, unverified stock availability, and disconnected delivery updates. This platform bridges buyers and material yard administrators inside a unified, role-protected portal:

- **For Customers (Homeowners, Builders & Civil Contractors):** Browse verified materials across core construction categories with live yard pricing, compare SKUs side by side, generate approximate sq.ft.-based BOQ material estimates, request formal quotations, manage a stock-validated shopping cart, track dispatch and deliveries step by step, download PDF tax invoices, book technical consultancy, and query an integrated **AI Construction Assistant**.
- **For Administrators & Suppliers:** Manage store operations from a live MongoDB analytics command console (`6` Recharts charts), prevent duplicate product/SKU entries, update pricing and time-limited offers with historical tracking, control inventory atomically (`In Stock` / `Low Stock` / `Out of Stock`), link supplier product catalogs, verify payments and refunds cleanly, assign delivery fleet references (`THC-DEL`), review customer BOQs, and export reports to PDF and Excel.

---

## 🎯 Project Objectives

1. **Simplify Construction Material Purchasing:** Deliver a responsive storefront and authenticated customer catalog with category browsing, search, multi-filter sorting, and stock-clamped cart checkout.
2. **Manage Inventory, Suppliers & Pricing Accurately:** Maintain normalized SKU records, supplier associations, configurable minimum reorder thresholds, atomic stock movements, and full price history logs.
3. **Provide Construction Cost Estimation & BOQ Generation:** Calculate approximate material quantities (cement, steel, bricks, sand, aggregates, paint, tiles, plumbing, electrical) by built-up area, floors, and quality tier (`Basic` / `Standard` / `Premium`) matched to live catalog prices.
4. **Automate Quotations, Orders, Deliveries & Billing:** Support BOQ-to-Quotation conversions, validated order fulfillment transitions, delivery tracking references, single-restock cancellation safeguards, payment settlement checks, and server-validated GST tax invoices.
5. **Offer Grounded AI Material Guidance:** Provide conversational Q&A, material recommendations, out-of-stock alternatives, and indicative budget planning backed strictly by real MongoDB catalog records—without fabricating prices or stock counts.

---

## 🛠️ Technologies Used

| Layer | Verified Technologies & Versions (`package.json`) | Role in Architecture |
| :--- | :--- | :--- |
| **Frontend Core** | `React 18` (`^18.3.1`), `React DOM` (`^18.3.1`), `React Router DOM` (`^6.28.2`) | Component UI, separate Public / Customer / Admin layouts, lazy-loaded route code splitting |
| **Build & Styling** | `Vite 6` (`^6.0.11`), `Tailwind CSS 3` (`^3.4.17`), `PostCSS`, `Autoprefixer`, `Lucide React` (`^0.475.0`) | Fast dev HMR, Vite `/api` proxy, Rollup vendor chunk splitting, responsive Luxury Charcoal theme |
| **Charts & Exports** | `Recharts` (`^2.15.4`), `jsPDF` (`^4.2.1`), `jsPDF-AutoTable` (`^5.0.9`), `xlsx` (`^0.18.5`) | Interactive admin analytics charts, on-demand PDF invoices/BOQs/quotations & Excel reports |
| **HTTP Client** | `Axios` (`^1.7.9`) | Centralized `/api` client, Bearer JWT request interceptor, normalized network/API errors |
| **Backend Server** | `Node.js` (ESM), `Express.js 4` (`^4.21.2`), `CORS` (`^2.8.5`), `express-rate-limit` (`^8.7.6`) | Modular REST APIs, centralized trusted-origin CORS validation, brute-force & AI rate limiters |
| **Auth & Security** | `jsonwebtoken` (`^9.0.2`), `bcryptjs` (`^2.4.3`), custom NoSQL sanitizer, SHA-256 reset tokens | Role-based JWT authorization (`admin` / `customer`), password hashing, operator injection guards |
| **Media & Email** | `multer` (`^2.5.0`), `nodemailer` (`^10.6.6`), `morgan` (`^1.10.0`), `dotenv` (`^16.4.7`) | Safe image uploads (`/uploads`), SMTP/dev password recovery links, HTTP telemetry & env config |
| **Database** | `MongoDB` with `Mongoose 8` (`^8.9.5`) | Persistence across `19` domain schemas & atomic sequential ID `Counter` documents |
| **Dev & QA Tools** | `nodemon` (`^3.1.9`), `concurrently` (`^9.1.2`), `@vitejs/plugin-react` (`^4.3.4`), `tests/runAllTests.mjs` | Parallel API + UI development and `7` automated end-to-end integration test suites |

---

## 🏛️ System Architecture

```mermaid
flowchart LR
    subgraph Client ["Frontend (React 18 + Vite 6 + Tailwind CSS)"]
        UI["Public, Customer & Admin Portals\n(React.lazy Code-Split Routes)"]
        API["Centralized Axios Client\n(Bearer JWT Interceptor)"]
        PDF["Dynamic Export Chunk\n(jsPDF + AutoTable + XLSX)"]
    end

    subgraph Server ["Backend REST API (Express.js 4 · Port 5000)"]
        SEC["CORS Policy (corsConfig.js)\nSecurity Headers & Mongo Sanitizer\nLogin / Recovery / AI Rate Limiters"]
        AUTH["JWT Auth & RBAC Middleware\n(protect & authorize)"]
        CTRL["20 Controllers & Domain Engines\n• estimationEngine.js\n• recommendationEngine.js\n• aiAssistantService.js\n• invoiceHelper.js"]
        UPL["Multer Media Serving\n(/uploads sandbox CSP)"]
    end

    subgraph DB ["Database Layer (MongoDB · Mongoose 8)"]
        MDB[("thulasy_construction_db\n19 Indexed Collections\n& Atomic Counters")]
        LLM["Optional External LLM Provider\n(or Grounded Catalog/FAQ Fallback)"]
    end

    UI --> API
    UI -. on-demand export .-> PDF
    API -- "/api & /uploads\n(Vite Proxy / CORS)" --> SEC
    SEC --> AUTH
    AUTH --> CTRL
    SEC --> UPL
    CTRL --> MDB
    CTRL -. when key configured .-> LLM
```

---

## 🧩 System Modules

| Module | Responsibilities & Key Implementation Files |
| :--- | :--- |
| **1. Admin Module** | Executive KPI metrics & `6` Recharts charts (`/admin/dashboard`), customer search & account governance (`Active` / `Inactive` / `Blocked` without password exposure), `9` operational reports, company/tax/estimation settings, consultancy bookings, enquiries & diagnostics (`AdminDashboardPage.jsx`, `AdminUsersPage.jsx`, `AdminReportsPage.jsx`, `AdminSettingsPage.jsx`). |
| **2. Customer Module** | Self-registration (`THC-CUS-XXXX` ID generation), portal login (`/login`) with Remember Me, storefront dashboard (`/customer/home`), profile & password management, stock-validated shopping cart (`/customer/cart`), side-by-side price comparison (`/customer/price-comparison`), consultancy, contact enquiries & notification alerts (`CustomerDashboardPage.jsx`, `CustomerProfilePage.jsx`, `CustomerCartPage.jsx`). |
| **3. Product Management** | Catalog CRUD (`THC-PRD-XXXX`), local image uploads, duplicate product name/SKU guard (`productDuplicateAudit.js`, HTTP `409`), customer multi-filter search & related product details (`adminProductController.js`, `AdminProductsPage.jsx`, `CustomerProductsPage.jsx`, `CustomerProductDetailPage.jsx`). |
| **4. Category Management** | Construction category management (`Cement`, `Steel`, `Bricks`, `Sand`, `Aggregates`, `Tiles`, `Paint`, `Plumbing`, `Electrical`, `Roofing`) with thumbnails and guarded deletion blocking removal unless associated products are reassigned (`adminCategoryController.js`, `AdminCategoriesPage.jsx`, `CustomerCategoriesPage.jsx`). |
| **5. Stock & Price Management** | Threshold-driven stock status (`In Stock`, `Low Stock`, `Out of Stock`), manual adjustments (`Add` / `Reduce` / `Set`) with `StockMovement` logs, scheduled promotional offers, expired offer cleanup & `PriceHistory` ledger (`adminStockController.js`, `adminPriceController.js`, `AdminStockPage.jsx`, `AdminPricingPage.jsx`). |
| **6. Supplier Management** | Vendor profiles (`THC-SUP-XXXX`), contact details, supplied categories, product associations & active status toggles (`adminSupplierController.js`, `AdminSuppliersPage.jsx`, `Supplier.js`). |
| **7. Order, Delivery & Payment Management** | Backend-validated lifecycle (`Pending` → `Confirmed` → `Processing` → `Ready for Dispatch` → `Shipped` → `Delivered` / `Cancelled`), delivery driver/vehicle assignment (`THC-DEL`) & proof of delivery, verified payment transitions, duplicate-safe refunds, single-restock cancellations & PDF tax invoices (`adminOrderController.js`, `adminPaymentController.js`, `invoiceHelper.js`, `CustomerOrdersPage.jsx`). |
| **8. Quotation Management** | Direct quote requests or BOQ conversions (`THC-QUO-XXXX`), custom itemized charges, validity dates, customer Accept/Reject actions & PDF quotation export (`adminQuotationController.js`, `AdminQuotationsPage.jsx`, `CustomerQuotationsPage.jsx`). |
| **9. BOQ and Cost Estimation** | Project detail intake, admin-configurable estimation ratios & tax/delivery thresholds, editable material quantities, out-of-stock alternative matching, historical price snapshots on saved BOQs, cart transfer & downloadable PDF BOQ (`boqController.js`, `estimationEngine.js`, `CustomerCostEstimatorPage.jsx`, `AdminBoqsPage.jsx`). |
| **10. AI Assistant / Chatbot** | Role-protected assistant (`/customer/ai-assistant`) with conversation threads, live catalog price/stock grounding, Smart Material Recommender (`recommendationEngine.js`), BOQ explanations, 9-category indicative budget planner, prompt-injection guards, customer feedback (`Helpful` / `Not Helpful`), admin FAQ/config UI & automatic Catalog/FAQ fallback mode (`aiAssistantController.js`, `aiAssistantService.js`, `adminChatbotController.js`). |

---

## ✨ Key Features

- **Role-Based Security & Recovery:** Separate Customer (`/login`) and Admin (`/admin/login`) experiences backed by JWT verification, bcrypt password hashing, strict role isolation (`403` on unauthorized admin API calls), login/reset/AI rate limiters, NoSQL operator sanitization, and single-use SHA-256 Forgot/Reset Password links.
- **Server-Side Pricing & Atomic Inventory Integrity:** Order totals, delivery thresholds, tax rates, BOQ costs, and invoice payloads are always calculated and verified on the Express server; orders guard against negative inventory, double stock deduction/restoration, and duplicate refunds.
- **Live Pricing & Offer Synchronization:** Updating product prices or offers in Admin Pricing reflects immediately across the Customer Catalog, Price Comparison, Cart, and new BOQ estimates while preserving original price snapshots on previously saved BOQs.
- **Professional PDF & Excel Reporting:** One-click client-side `jsPDF` documents (BOQs, Quotations, Invoices, Admin Summary Reports), print templates, and `.xlsx` exports loaded dynamically on demand via Vite code splitting.
- **Automated Quality & Integrity Verification:** Consolidated test runner (`npm test`) executing `7` integration suites alongside standalone MongoDB health (`npm run health`) and database integrity (`npm run audit:db`) scripts.

---

## 📸 Screenshots

Actual rendered screenshots captured from the live running application (`1440×980` desktop viewport) stored in [docs/screenshots/](./docs/screenshots):

| Public Homepage | Customer Portal Home |
| :---: | :---: |
| ![Public Homepage](./docs/screenshots/homepage.png) | ![Customer Dashboard](./docs/screenshots/customer-dashboard.png) |
| **Product Catalog & Filters** | **BOQ & Cost Estimator** |
| ![Product Catalog](./docs/screenshots/product-catalog.png) | ![BOQ Estimator](./docs/screenshots/boq-estimator.png) |
| **AI Construction Assistant** | **Admin Analytics Dashboard** |
| ![AI Construction Assistant](./docs/screenshots/ai-assistant.png) | ![Admin Dashboard](./docs/screenshots/admin-dashboard.png) |

---

## 📁 Project Folder Structure

```text
THULASI-AND-CO-PROJECT/
├── .gitignore                          # Excludes node_modules, dist, .env*, backups, logs & cache
├── package.json                        # Root scripts (dev, seed, build, health, audit:db, test)
├── package-lock.json
├── README.md
├── docs/                               # Technical guides, specs & captured screenshots
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_DOCUMENTATION.md
│   ├── PROJECT_SETUP.md
│   ├── TESTING_REPORT.md
│   └── screenshots/                    # 6 live rendered application PNG screenshots
│       ├── homepage.png
│       ├── customer-dashboard.png
│       ├── product-catalog.png
│       ├── boq-estimator.png
│       ├── ai-assistant.png
│       └── admin-dashboard.png
├── tests/                              # Consolidated integration & security test suite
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
│   │   └── healthCheck.mjs             # Database connectivity & collection health check
│   ├── uploads/                        # Catalog media assets
│   │   ├── categories/                 # Category images (thc-cat-0001.jpg .. 0010.jpg)
│   │   └── products/                   # Product photos (thc-prd-0001.jpg .. 0012.jpg)
│   └── src/
│       ├── app.js                      # Express pipeline: CORS, security headers, sanitizer, routes
│       ├── server.js                   # MongoDB connection, starter seeding & graceful shutdown
│       ├── config/                     # corsConfig.js, db.js, env.js
│       ├── controllers/                # 20 route controllers (Auth, Customer, BOQ, AI, Admin CRUD)
│       ├── middleware/                 # authMiddleware, errorMiddleware, rateLimiter, sanitize, upload
│       ├── models/                     # 19 Mongoose schemas (User, Product, Order, BOQ, Payment, etc.)
│       ├── routes/                     # index, authRoutes, customerRoutes, aiRoutes, admin*Routes
│       ├── services/                   # aiAssistantService.js
│       └── utils/                      # estimationEngine, recommendationEngine, invoiceHelper, seeds, audit
└── frontend/
    ├── .env.example                    # Frontend environment template
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── postcss.config.js
    ├── tailwind.config.js              # Luxury Charcoal palette & typography tokens
    ├── vite.config.js                  # Dev proxy (/api, /uploads -> :5000) & Rollup chunk splitting
    ├── public/
    │   └── images/
    │       └── hero-materials-banner.jpg
    └── src/
        ├── App.jsx                     # Lazy-loaded route tree, ErrorBoundary & 404/403/500 views
        ├── index.css                   # CSS custom properties & base styles
        ├── main.jsx
        ├── components/                 # brand/, common/, customer/, navigation/
        ├── context/                    # AuthContext.jsx, CartContext.jsx, ToastContext.jsx
        ├── layouts/                    # PublicLayout.jsx, CustomerLayout.jsx, AdminLayout.jsx
        ├── pages/                      # public/ (7), customer/ (17), admin/ (18) pages
        ├── services/
        │   └── api.js                  # Shared Axios client, token storage & API wrappers
        └── utils/
            └── exportUtils.js          # Dynamic jsPDF / AutoTable / XLSX exporters & print helper
```

---

## ⚙️ Installation and Setup

### Prerequisites
- **Node.js** `v18+` (includes `npm`)
- **MongoDB Community Server** running locally on `127.0.0.1:27017`
- **Git**

### Step 1: Clone the Repository
```bash
git clone https://github.com/raghul667/THULASI-AND-CO-PROJECT.git
cd THULASI-AND-CO-PROJECT
```

### Step 2: Install All Dependencies
Install dependencies across root, backend, and frontend:
```bash
npm run install:all
```
Or install each workspace separately:
```bash
npm install
cd backend && npm install
cd ../frontend && npm install
```

### Step 3: Seed Initial Catalog & Starter Accounts
After creating `backend/.env` and `frontend/.env` (see [Environment Configuration](#-environment-configuration)), seed initial categories, suppliers, products, FAQs, and starter accounts idempotently:
```bash
npm run seed
```
> **Security Note:** Review `backend/src/utils/seedFoundation.js` locally for starter development emails/IDs and rotate all starter passwords immediately before deploying to any shared environment.

### Step 4: Run the Application Locally
Start both Express (`:5000`) and Vite (`:5173`) concurrently from the repository root:
```bash
npm run dev
```
Or run backend and frontend in separate terminals:
```bash
# Terminal 1 – Express API Server (http://localhost:5000)
npm run dev:backend

# Terminal 2 – Vite React Application (http://localhost:5173)
npm run dev:frontend
```

---

## 🔐 Environment Configuration

Create local `.env` files from the provided `.env.example` templates. **Never commit `.env` files, database dumps, or private API keys to Git.**

### Backend (`backend/.env` from `backend/.env.example`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/thulasy_construction_db

# Set a unique random secret key
JWT_SECRET=<your_long_random_jwt_secret>
JWT_EXPIRES_IN=7d
JWT_REMEMBER_EXPIRES_IN=30d
PASSWORD_RESET_EXPIRES_MINUTES=30

# Explicitly trusted frontend origins
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
API_BASE_URL=http://localhost:5000/api

# Optional SMTP configuration (leave blank in development to use dev reset links)
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM="THULASI AND CO Security" <no-reply@example.com>

# Optional LLM credentials (leave unset to run grounded Catalog & FAQ Fallback Mode)
# LLM_API_KEY=<your_llm_api_key>
# GEMINI_API_KEY=<your_gemini_api_key>
# OPENAI_API_KEY=<your_openai_api_key>
```

### Frontend (`frontend/.env` from `frontend/.env.example`)
```env
# Relative /api uses Vite dev proxy to http://127.0.0.1:5000; set full backend URL if hosted separately
VITE_API_BASE_URL=/api
VITE_APP_NAME=Srii Thulasi Trader's
```

---

## 🚦 API Overview & Testing

Full endpoint reference and schemas are maintained in [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md), [docs/DATABASE_DOCUMENTATION.md](./docs/DATABASE_DOCUMENTATION.md), and [docs/PROJECT_SETUP.md](./docs/PROJECT_SETUP.md).

- `/api/health`, `/api/health/verify` — Server & MongoDB connectivity diagnostics
- `/api/auth/*` — Admin/Customer logins, registration, session profile & password recovery
- `/api/catalog/*` — Live material search, filter/sort, category counts, public company info & contact form
- `/api/customer/*` — Cart, checkout, order tracking, invoices, BOQs, quotations, consultancy & alerts
- `/api/ai/*` — Conversational AI advisor, material recommendations, budget planner & reply feedback
- `/api/admin/*` — Analytics, catalog CRUD, pricing, stock, suppliers, orders, deliveries, payments, reports & settings

### Build, Health & Integration Verification Commands
```bash
# Build production frontend bundle (verified clean Rollup code splitting)
npm run build

# Verify MongoDB connection & relational database integrity
npm run health
npm run audit:db

# Execute all 7 automated regression & security suites
npm test
```

See [docs/TESTING_REPORT.md](./docs/TESTING_REPORT.md) for detailed test execution breakdowns.

---

## 🚀 Future Enhancements

- **Payment Gateway Integration:** Connect webhook-verified online checkout providers (such as Razorpay or Stripe) alongside the existing admin-verified settlement ledger.
- **SMS & WhatsApp Delivery Alerts:** Send automated order dispatch, quotation acceptance, and low-stock notifications via messaging APIs.
- **Real-Time Fleet GPS Tracking:** Extend delivery dispatch records (`THC-DEL`) with live vehicle route updates via WebSockets.
- **Multi-Warehouse & GST E-Invoicing:** Support regional warehouse stock transfers and structured GST e-Way Bill / e-Invoice exports.
- **CAD / Engineering Sheet BOQ Import:** Allow contractors to upload tabular structural estimates for automated SKU matching against yard pricing.

---

## 🏁 Conclusion

**THULASI AND CO – House Construction Material Management Platform** demonstrates a production-structured full-stack MERN system uniting construction material e-commerce, sq.ft.-driven BOQ estimation, AI-assisted recommendations, and verified supply-yard governance. With strict server-side pricing validation, atomic stock controls, centralized CORS and RBAC protections, and a 7-suite automated verification harness, the platform offers a reliable, extensible codebase for final-year academic evaluation and real-world construction material trade workflows.
