# DATABASE DOCUMENTATION — Srii Thulasi Trader's Platform

Database Engine: **MongoDB** via **Mongoose ODM** (`thulasy_construction_db`)

---

## Collections Overview

| Collection | Model File | Unique Identifier(s) | Purpose |
| :--- | :--- | :--- | :--- |
| `users` | `User.js` | `email`, `customerId` (`THC-CUS-XXXX`), `adminId` (`THC-ADM-XXXX`) | Customer and Admin accounts with bcrypt hashes & status control |
| `categories` | `Category.js` | `categoryId` (`THC-CAT-XXXX`), `name` | Construction material categories (`Cement`, `Steel`, etc.) |
| `suppliers` | `Supplier.js` | `supplierId` (`THC-SUP-XXXX`), `email` | Material vendors, supplied categories & supplied product refs |
| `products` | `Product.js` | `productId` (`THC-PRD-XXXX`) | SKU catalog with purchase/selling price, discount, offers & stock |
| `pricehistories` | `PriceHistory.js` | — | Audit log of product price & discount changes |
| `stockmovements` | `StockMovement.js` | — | Inventory movement ledger (`Add`, `Reduce`, `Set`, `Order Deduct`, `Order Restock`) |
| `carts` | `Cart.js` | `customer` (one per user) | Shopping cart item lines referencing active `Product` docs |
| `orders` | `Order.js` | `orderId` (`THC-ORD-XXXX`), `invoice.invoiceNumber`, `delivery.deliveryRef` | Customer orders, server-computed totals, delivery info, cancellations & audit logs |
| `payments` | `Payment.js` | `paymentId` (`THC-PAY-XXXX`) | Payment & refund ledger linked 1:1 with `Order` |
| `quotations` | `Quotation.js` | `quotationId` (`THC-QUO-XXXX`) | Custom quotes requested directly or converted from saved BOQs |
| `boqs` | `BOQ.js` | `boqId` (`THC-BOQ-XXXX`) | Saved customer BOQs with locked historical price & multiplier snapshots |
| `enquiries` | `Enquiry.js` | `enquiryId` (`THC-ENQ-XXXX`) | Contact form & product inquiries with admin response tracking |
| `consultancies` | `Consultancy.js` | `bookingId` (`THC-CON-XXXX`) | Construction consultancy bookings, assigned consultants & status |
| `notifications` | `Notification.js` | — | User-scoped alerts (`Order`, `Quotation`, `Consultancy`, `Enquiry`, `System`) |
| `chatbotconversations` | `ChatbotConversation.js` | `conversationId` (`THC-CHAT-XXXX`) | Customer AI Assistant & support chat transcripts + response feedback |
| `faqs` | `FAQ.js` | `faqId` (`THC-FAQ-XXXX`) | Approved construction FAQs and company knowledge entries |
| `companysettings` | `CompanySetting.js` | `key` (`thulasy_settings`) | Company details, tax, security, BOQ estimation ratios & AI config |
| `counters` | `Counter.js` | `_id` (sequence name) | Atomic counters guaranteeing collision-free domain IDs |
| `platformmetas` | `PlatformMeta.js` | `key` (`platform_foundation`) | Live MongoDB read/write diagnostic document |

---

## Core Relationships

- `Product.category -> Category._id`, `Product.supplier -> Supplier._id`
- `Cart.customer -> User._id`, `Cart.items[].product -> Product._id`
- `Order.customer -> User._id`, `Order.items[].product -> Product._id`, `Order.cancellation.reviewedBy -> User._id`
- `Payment.order -> Order._id`, `Payment.customer -> User._id`, `Payment.verifiedBy -> User._id`
- `BOQ.customer -> User._id`, `BOQ.items[].product -> Product._id`, `BOQ.convertedQuotation -> Quotation._id`
- `Quotation.customer -> User._id`, `Quotation.boqRef -> BOQ._id`
- `Notification.recipient -> User._id`
- `ChatbotConversation.customer -> User._id`

---

## Key Indexes & Integrity Rules

- **User**: `email`, `customerId` (sparse), and `adminId` (sparse) are unique; `password`, `resetPasswordTokenHash`, and `resetPasswordExpiresAt` have `select: false` and are stripped in `toJSON()`.
- **Product**: Indexed by `{ category: 1, status: 1 }`, `{ stockStatus: 1 }`, `{ sellingPrice: 1 }`, `{ supplier: 1 }`. `availableQuantity >= 0` enforced at schema level and atomic checkout/deduction (`availableQuantity: { $gte: qty }`).
- **Order**: Indexed by `{ customer: 1, orderDate: -1 }`, `{ orderStatus: 1, orderDate: -1 }`, `{ paymentStatus: 1 }`, `{ 'delivery.status': 1 }`, `{ 'delivery.deliveryRef': 1 }` (sparse), `{ 'invoice.invoiceNumber': 1 }` (sparse), `{ 'cancellation.requestStatus': 1 }`. Flags `stockDeducted` & `stockRestored` guarantee stock cannot be deducted or restored more than once.
- **Payment**: Indexed by `{ status: 1, paymentDate: -1 }`, `{ order: 1 }`, `{ customer: 1 }`. `refundAmount` is bounded strictly by payment `amount` and atomic refund guards reject duplicate full refunds.
- **ChatbotConversation**: Compound indexes `{ botType: 1, status: 1, updatedAt: -1 }` and `{ customer: 1, botType: 1, updatedAt: -1 }`. Strict controller checks prevent cross-customer conversation reads.

---

## Database Verification & Maintenance

Run non-destructive schema & relational integrity verification at any time:

```bash
npm run audit:db
```

Inspects duplicate unique keys, negative stock/prices, orphaned foreign keys, order vs item totals, stock restoration flags, refund bounds, invoice uniqueness, and AI/notification ownership without altering existing records.
