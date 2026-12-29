# API DOCUMENTATION — Srii Thulasi Trader's Platform

**Base URL:** `/api` (Vite dev proxy forwards `/api` to `http://127.0.0.1:5000`)  
**Authentication:** Bearer JWT passed via `Authorization: Bearer <token>` header.  
**Response Envelope:** `{ success: boolean, message?: string, data?: object, errors?: string[] }`

---

## 1. Health & Diagnostics (`/api/health`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns Express runtime metrics, environment, MongoDB status, and ping latency |
| `POST` | `/api/health/verify` | Public | Performs live MongoDB read/write round-trip verification |

---

## 2. Public Catalog & Contact (`/api/catalog`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/catalog/products` | Public | Query products with search, category, price range, discount, availability, sorting & pagination; returns `Cache-Control: no-store` |
| `GET` | `/api/catalog/products/:id` | Public | Product details with live pricing, offers & up to 4 related products |
| `GET` | `/api/catalog/company` | Public | Returns public Srii Thulasi Trader's contact details, proprietor, GSTIN, logo & tax settings |
| `POST` | `/api/catalog/contact` | Public | Submit general customer inquiry stored in MongoDB |

---

## 3. Authentication & Recovery (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/customer/register` | Public | Registers new customer (`THC-CUS-XXXX`), bcrypt hashes password (`POST /register` alias) |
| `POST` | `/api/auth/customer/login` | Public (Rate-limited) | Authenticates customer by Customer ID or Email |
| `POST` | `/api/auth/admin/login` | Public (Rate-limited) | Authenticates administrator by Admin ID (`THC-ADM-XXXX`) or Email |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Unified portal login |
| `POST` | `/api/auth/logout` | Public | Stateless logout acknowledgment |
| `POST` | `/api/auth/forgot-password` | Public (Rate-limited) | Generates time-limited SHA-256 single-use recovery token |
| `GET` | `/api/auth/verify-reset-token/:token` | Public | Validates reset token expiry & role |
| `POST` | `/api/auth/reset-password` | Public (Rate-limited) | Updates bcrypt password hash and invalidates token |
| `GET` | `/api/auth/me` | Authenticated | Hydrates active user profile from MongoDB |
| `GET` | `/api/auth/customer-overview` | Customer | Customer portal overview telemetry |
| `GET` | `/api/auth/admin-overview` | Admin | Admin console overview user metrics |

---

## 4. Customer Portal (`/api/customer`, requires Customer JWT)

| Domain | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Profile** | `GET / PUT` | `/api/customer/profile` | View or update customer details and address |
| **Password** | `PUT` | `/api/customer/change-password` | Change password with current password check |
| **Cart** | `GET` | `/api/customer/cart` | Hydrated cart with live backend unit prices & stock clamping |
| **Cart** | `POST / PUT / DELETE` | `/api/customer/cart/items` (`/:productId`) | Add, merge duplicates, set quantity, or remove item |
| **Checkout** | `POST` | `/api/customer/cart/checkout` | Server-recalculated checkout generating `Order` & `Payment` (`Pending`) |
| **Orders** | `GET` | `/api/customer/orders` & `/:id` | Customer-isolated order history, timeline & delivery tracking |
| **Orders** | `POST / PATCH` | `/api/customer/orders/:id/cancel-request` & `/cancel` | Request or process eligible cancellation |
| **Invoices** | `GET` | `/api/customer/orders/:id/invoice` | Server-validated invoice data (`THC-INV-XXXX`) |
| **BOQ** | `GET` | `/api/customer/boq/config` | Configurable ratios, quality multipliers & disclaimer |
| **BOQ** | `POST` | `/api/customer/boq/calculate` | Server-side calculation matched with live MongoDB catalog SKUs |
| **BOQ** | `GET / POST / PUT` | `/api/customer/boqs` & `/:id` | Save, inspect, or edit own BOQs with historical price snapshots |
| **BOQ** | `POST` | `/api/customer/boqs/:id/request-quotation` | Submit saved BOQ for formal quotation review |
| **Quotations** | `GET / POST / PATCH` | `/api/customer/quotations` & `/:id/respond` | List quotes, request quote, Accept/Reject sent quotes |
| **Consultancy** | `GET / POST` | `/api/customer/consultancy` | View or book civil consultancy appointments |
| **Enquiries** | `GET / POST` | `/api/customer/enquiries` | View submitted inquiries or create new inquiry |
| **Notifications** | `GET / PATCH` | `/api/customer/notifications` & `/read-all`, `/:id/read` | List alerts & mark read |

---

## 5. AI Construction Assistant (`/api/ai`, requires Customer JWT)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ai/config` | Customer | AI availability toggle, welcome text, suggested prompts, disclaimers |
| `GET / POST` | `/api/ai/conversations` & `/:id` | Customer | Customer-isolated AI conversation threads |
| `POST` | `/api/ai/chat` | Customer (Rate-limited) | Prompt-injection-safe chat grounded in live catalog, FAQs & user BOQs/orders |
| `POST` | `/api/ai/recommend` | Customer (Rate-limited) | Smart material recommender pairing OOS SKUs with same-category alternatives |
| `POST` | `/api/ai/budget-estimate` | Customer (Rate-limited) | Indicative category-wise construction material budget planner |
| `POST` | `/api/ai/feedback` | Customer | Submit Helpful / Not Helpful / Report Incorrect rating |

---

## 6. Admin Console (`/api/admin`, requires Admin JWT)

- **Users (`/api/admin/customers`)**: `GET /`, `GET /:id`, `PUT /:id`, `PATCH /:id/status`, `DELETE /:id`
- **Dashboard (`/api/admin/dashboard/analytics`)**: `GET` live MongoDB KPIs and 6 chart series
- **Products (`/api/admin/products`)**: `GET`, `GET /:id`, `POST` (multipart upload), `PUT /:id`, `DELETE /:id`
- **Categories (`/api/admin/categories`)**: `GET`, `POST`, `PUT /:id`, `DELETE /:id?reassignTo=...`
- **Pricing (`/api/admin/pricing`)**: `GET`, `GET /history`, `POST /remove-expired`, `PUT /:id`
- **Stock (`/api/admin/stock`)**: `GET`, `GET /history`, `POST /:id/adjust`
- **Suppliers (`/api/admin/suppliers`)**: `GET`, `GET /:id`, `POST`, `PUT /:id`, `PUT /:id/products`, `DELETE /:id`
- **Orders (`/api/admin/orders`)**: `GET`, `GET /:id`, `POST`, `PATCH /:id/status`, `PATCH /:id/delivery`, `PATCH /:id/cancellation`, `GET /:id/invoice`, `POST /:id/notes`
- **Payments (`/api/admin/payments`)**: `GET`, `PATCH /:id/status`, `POST /:id/refund`
- **Enquiries (`/api/admin/enquiries`)**: `GET`, `POST /:id/respond`, `PATCH /:id/status`
- **Quotations (`/api/admin/quotations`)**: `GET`, `POST`, `PUT /:id`, `POST /:id/send`
- **BOQs (`/api/admin/boqs`)**: `GET`, `GET /:id`, `PATCH /:id/status`, `POST /:id/convert-quotation`
- **Consultancy (`/api/admin/consultancy`)**: `GET`, `PATCH /:id`
- **Reports (`/api/admin/reports`)**: `GET ?type={sales|customer|product|inventory|order|payment|supplier|quotation|consultancy|boq|delivery|refunds}&period=...`
- **Chatbot & AI (`/api/admin/chatbot`)**: `GET/POST/PUT/DELETE /faqs`, `GET /overview`, `PATCH /conversations/:id/resolve`, `GET/PUT /ai-settings`
- **Settings (`/api/admin/settings`)**: `GET /`, `PUT /profile`, `PUT /password`, `PUT /company` (logo upload + JSON configs)
