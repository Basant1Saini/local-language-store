# Feature Tickets (FEATURE-TICKETS.md)

This file lists every feature as a ticket/story, organized by screen and flow. All tickets are scoped for the single continuous build (Rule 8).

## TP — Public Pages (Guest Role)

### TP-1: Home Page (`/`)
**Goal:** Landing page with featured free guides and store CTA  
**Content:** Featured guides (top 4), category chips, link to store, store settings branding  
**UI:** Grid of guide cards + hero banner  
**Acceptance:** Page loads < 2s, Devanagari titles render correctly

### TP-2: Guides Library (`/guides`)
**Goal:** List all free guides with filters  
**Content:** Guide cards (title, category, language tag), category filter dropdown, language filter  
**UI:** Responsive grid, cards with title + short preview  
**Acceptance:** Filters work, search works, WhatsApp share on each card

### TP-3: Guide Reader (`/guide/:slug`)
**Goal:** Read a single free guide's full content  
**Content:** Full guide body (Hindi/Devanagari supported), print button, WhatsApp share  
**UI:** Article layout, reading-friendly typography  
**Acceptance:** Hindi text renders correctly, print works

### TP-4: Storefront (`/store`)
**Goal:** Browse paid digital products  
**Content:** Product grid (title, price, category), price filter, category filter  
**UI:** Grid of product cards with "Buy" button  
**Acceptance:** Filters work, prices render in INR (₹)

### TP-5: Product Detail (`/product/:slug`)
**Goal:** Product details + UPI checkout info  
**Content:** Product title, description, price (₹49-₹299), UPI QR code, UPI ID, "Pay via UPI" button  
**UI:** Layout: image/QR left, details right; mobile stack  
**Acceptance:** QR renders correctly, price correct, UPI ID from store_settings

### TP-6: UPI Payment Submission (`/upi-submit`)
**Goal:** Submit payment proof for manual verification  
**Content:** Form: name, email_or_whatsapp, utr_12_digit (12 digits), screenshot upload  
**UI:** Form with validation, file input (image only)  
**Acceptance:** Form validates UTR length, file accepts images only, submits to /upi-submit

### TP-7: Order Status / Download Vault (`/order/:order_code`)
**Goal:** Check order status, download approved items  
**Content:** Order code display, status badge (pending/approved/rejected), download buttons if approved  
**UI:** Status card, download links hidden if not approved  
**Acceptance:** Approved → downloads appear; Pending → wait message; Rejected → resubmit prompt

## TA — Admin Pages (Admin Role)

### TA-1: Admin Login (`/admin/login`)
**Goal:** Authenticate admin  
**Content:** Email + password form  
**UI:** Simple centered form  
**Acceptance:** Wrong credentials → 401; Correct → redirect /admin/dashboard, cookie set

### TA-2: Admin Dashboard (`/admin/dashboard`)
**Goal:** Overview KPI cards  
**Content:** Total guides, total products, pending orders, approved revenue  
**UI:** 4 KPI cards + quick action links  
**Acceptance:** Numbers match DB counts

### TA-3: Order Verification (`/admin/orders/verify`)
**Goal:** Approve/reject pending orders  
**Content:** List of pending orders with UTR number + payment screenshot side-by-side, approve/reject buttons  
**UI:** Table/cards with image thumbnail + action buttons  
**Acceptance:** Approve → status='approved' + redirect back; Reject → status='rejected'

### TA-4: Guide Manager (`/admin/guides`)
**Goal:** CMS for free guides  
**Content:** Create/edit/delete guides (title, slug, content, category, language, published)  
**UI:** Form + list table  
**Acceptance:** New guide appears in /guides; edit updates content; delete removes

### TA-5: Product Manager (`/admin/products`)
**Goal:** CMS for paid products  
**Content:** Create/edit/delete products (title, slug, description, price, content_url, category, language, published)  
**UI:** Form + list table  
**Acceptance:** New product appears in /store; price displays in storefront

### TA-6: Settings (`/admin/settings`)
**Goal:** Store configuration  
**Content:** UPI ID, UPI name, support WhatsApp, support email, currency, price ranges  
**UI:** Form with input fields  
**Acceptance:** Changes reflect in UPI QR on product page

## TE — Technical / System Tickets

### TE-1: Database Layer (`store.db`)
**Goal:** SQLite schema + seed data via `node:sqlite` DatabaseSync  
**Tasks:** Create all tables (users, categories, guides, products, orders, store_settings), seed default data, indexes  
**Acceptance:** `node server.js` starts without error; Hindi text round-trips correctly

### TE-2: HTTP Server + Routing (`server.js`)
**Goal:** Single-file HTTP server with all routes  
**Tasks:** Route table (public + admin), session cookie middleware, static file serving  
**Acceptance:** All 13 screens respond with 200; unknown routes → 404

### TE-3: Admin Authentication
**Goal:** Session-cookie admin auth via scrypt  
**Tasks:** Login POST validates scrypt hash, set `admin_auth` cookie, protected routes check cookie  
**Acceptance:** Admin can access /admin/* only with valid cookie; wrong password → 401

### TE-4: Manual UPI Flow
**Goal:** Submit + verify payment proof  
**Tasks:** Form POST /upi-submit stores order, admin verify page shows pending orders, approve/reject updates DB  
**Acceptance:** Form saves order with status=pending; admin approve sets status=approved

### TE-5: CSV Export
**Goal:** Export Orders and Products as CSV  
**Tasks:** Admin download buttons generate CSV from current DB state  
**Acceptance:** CSV opens correctly, columns match DB fields

### TE-6: File Uploads & Storage
**Goal:** Upload screenshots/template files to `/public/assets/uploads/`  
**Tasks:** Multer-like native upload (fs writeFile), UUID filename, path saved in DB  
**Acceptance:** Uploaded file accessible via URL; DB path matches file

### TE-7: WhatsApp Share (client-side)
**Goal:** Share links via WhatsApp  
**Tasks:** Client JS `whatsapp://send?text=...` with clipboard fallback  
**Acceptance:** Share button opens WhatsApp or copies link

### TE-8: Devanagari / Hindi Support
**Goal:** Hindi text throughout  
**Tasks:** Font stack with Noto Sans Devanagari fallback, UTF-8 in all text fields  
**Acceptance:** Hindi titles/content render correctly on all screens

### TE-9: Error Handling & 404/500 Pages
**Goal:** Safe user-facing errors  
**Tasks:** 404 page for unknown routes, 500 page for server errors, no stack traces leaked  
**Acceptance:** /unknown-path → 404 page; errors never expose DB details

### TE-10: End-to-End Testing
**Goal:** Test all flows in browser  
**Tasks:** Home → guide reader; store → product → UPI submit → order page; admin login → dashboard → verify order  
**Acceptance:** All flows complete without error

## RT — Rollout Tickets (Deployment & Packaging)

### RT-1: ZIP Packaging
**Goal:** Package entire project as ZIP  
**Tasks:** Zip all files except node_modules/store.db/git; README with deployment steps  
**Acceptance:** ZIP contains all docs, public/, server.js, package.json

### RT-2: Deployment Docs (DEPLOYMENT.md)
**Goal:** Beginner-friendly free-tier deployment guide  
**Tasks:** Git init, GitHub repo, Render/Vercel/Netlify free tier setup, DNS, test  
**Acceptance:** First-time user can follow steps and deploy

### RT-3: Deployment Testing
**Goal:** Verify deployed site works  
**Tasks:** Open URL, test home page, admin login, UPI flow  
**Acceptance:** All critical paths work on deployed URL
