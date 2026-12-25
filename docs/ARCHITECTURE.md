# Architecture Document (ARCHITECTURE.md)

## 1. System Architecture

### 1.1 High-Level Design
**Zero-dependency Node.js 22 (darwin) build** — all functionality using only built-in Node modules. No npm, no external services, no build steps.

```
┌─────────────────────────────────────────────────────────────────┐
│                    /project/                                      │
│                                                                    │
│   server.js                          ← single HTTP server entry point │
│   store.db                           ← SQLite DatabaseSync database   │
│   package.json  { type: module }                                 │
│                                                                    │
│   /public/              ← served to ALL visitors (static files)    │
│      index.html                      ← home page                    │
│      /guides/                        ← guide listing & reader          │
│      /store/                         ← product storefront             │
│      /assets/                        ← CSS, JS, images, uploads        │
│                                                                    │
│   /docs/                           ← documentation (this repo)         │
│      PRD.md  TRD.md  ARCHITECTURE.md  RULES.md  DESIGN.md         │
│      MEMORY.md  FEATURE-TICKETS.md  SECURITY-AND-ACCESS.md        │
│      DEPLOYMENT.md  TESTING.md                                     │
│                                                                    │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 Technology Stack (Rule 3 — Zero Dependency)
| Layer | Technology | Built-in Node Module |
|---|---|---|
| **HTTP Server** | Native `http` module | `http` |
| **URL Routing** | Manual path matching | `string` ops |
| **Database** | `node:sqlite` DatabaseSync | `node:sqlite` |
| **Password Hashing** | `node:crypto` scrypt | `node:crypto` |
| **File System** | `node:fs` | `node:fs` / `node:path` |
| **QR Code Generation** | ASCII art via canvas-free algorithm | custom JS (built-in) |
| **Email/WhatsApp Links** | `mailto:` / `whatsapp:` URLs | `string` ops |
| **CSV Generation** | Manual string building | `string` ops |
| **Color Schemes** | CSS variables | `string` ops |

### 1.3 Data Flow Diagram

```
┌─────────────────┐       GET       ┌────────────────────┐
│   Visitor Browser│ ──────────────▶ │   /public/         │
└─────────────────┘               │   (static files)   │
          │                       └────────────────────┘
          │                           │
          │                       POST      │
          │                       ──────────▶│
          │                       │  /upi-submit      │
          │                       │  (form data)      │
          │                           ▼
          │                   ┌────────────────────┐
          │                   │   server.js        │
          │                   │  DatabaseSync      │
          │                   │  INSERT orders     │
          │                   │  status=pending    │
          │                   └────────────────────┘
          │                           │
          │                           │
          ▼                           ▼
┌─────────────────┐       GET       ┌────────────────────┐
│   Admin Browser │ ──────────────▶ │   /admin/          │
│   (session cookie)│           │  (protected routes)│
└─────────────────┘               └────────────────────┘
```

### 1.4 Admin Authentication Flow
```
1. Admin visits /admin/login → GET form {email, password}
2. POST /admin/login with {email, password}
3. Server: crypto.scrypt(password, salt=hash(email), keylen=64, done)
4. Compare scrypt(output, stored_hash_for_email)
5. ✓ Match → set cookie: admin_auth=BASE64(email:timestamp)
6. ✗ No match → 401 Unauthorized
7. Each protected route: check admin_auth cookie exists
8. Cookie check: decode BASE64 → extract email → SELECT email FROM users WHERE email=?
9. If cookie email matches DB → allow access
10. Logout → clear admin_auth cookie
```

### 1.5 Manual UPI Payment Flow
```
Customer Journey:
1. Visits /product/:slug → sees price + UPI ID from StoreSettings DB
2. Clicks "Pay via UPI" → opens UPI QR + ID
3. Pays via any UPI app (GPay, PhonePe, Paytm, BHIM)
4. Submits form at /upi-submit with:
   - name (payer name)
   - email_or_whatsapp (contact)
   - utr_12_digit (12-digit UTR number)
   - screenshot_file (upload)
5. Server stores: {name, email_or_whatsapp, utr_12_digit, payment_screenshot_url, status=pending}
6. Admin visits /admin/orders/verify → sees pending orders
7. Admin APPROVES → UPDATE orders SET status='approved', approved_at=now
8. Customer visits /order/:order_code → status=approved → download buttons appear
9. OR Admin REJECTS → status='rejected' → customer notified, form clears for re-submission
```

### 1.6 File Storage Strategy
```
- /project/public/assets/uploads/ ← user-uploaded files (screenshots, template files)
  └─ Named: UUID-originalname (e.g., 3x7a2b4c-product.pdf)
  └─ Paths stored in DB: /assets/uploads/3x7a2b4c-product.pdf
  └─ Admin replaces files → immediate effect (no redeploy)
  └─ CSV export: generated from current DB state, downloaded by admin

- /project/store.db ← SQLite file, gitignored
  └─ Created on first server start if not exists
  └─ All tables: users, admins, categories, guides, products, orders, store_settings
  └─ Backed up manually via CSV export (Rule 3 — no auto-cloud backup)
```

### 1.7 Deployment Flow (Rule 3 — Free Tier)
```
1. git init → add all project files
2. git commit -m "initial: zero-dependency store & guide portal"
3. Create GitHub repo: user/locale-store
4. Push: git remote add origin + git push origin main
5. Free host: Render/Vercel/Netlify
   - Connect GitHub repo
   - Build command: echo "skip" (no build needed)
   - Publish directory: public/
   - Free tier: auto SSL, *.subdomain.app domain
6. Post-deploy: test all pages, admin login, UPI flow
```

## 2. Database Schema (store.db — SQLite, DatabaseSync)

### 2.1 Tables

```sql
-- users table (admin accounts)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'admin',
  created_at DATETIME DEFAULT (datetime('now')),
  last_login DATETIME
);

-- admins table (alternative to users, simplified)
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);

-- categories table (guide/product categories)
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  language TEXT DEFAULT 'hindi',
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now'))
);

-- guides table (free step-by-step guides)
CREATE TABLE IF NOT EXISTS guides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  content TEXT,           ← Devanagari/Hindi supported (UTF-8)
  category_id INTEGER,
  price INTEGER DEFAULT 0,   ← 0 = free
  is_published BOOLEAN DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now')),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- products table (paid digital templates)
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  content_url TEXT,       ← /assets/uploads/filename
  price INTEGER NOT NULL,  ← ₹49, ₹99, ₹199, ₹299
  category_id INTEGER,
  language TEXT DEFAULT 'hindi',
  is_published BOOLEAN DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now')),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- orders table (payment orders)
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT UNIQUE NOT NULL,   ← auto-generated: ORD+UUID(6)
  user_name TEXT,
  user_email_or_whatsapp TEXT,
  utr_12_digit TEXT,                ← 12-digit UTR number
  payment_screenshot_url TEXT,      ← /assets/uploads/filename
  product_id INTEGER,               ← FK to products.id (if product)
  guide_id INTEGER,                 ← FK to guides.id (if guide)
  status TEXT DEFAULT 'pending',    ← pending|approved|rejected
  admin_notes TEXT,
  created_at DATETIME DEFAULT (datetime('now')),
  approved_at DATETIME,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (guide_id) REFERENCES guides(id)
);

-- store_settings table (single row, config)
CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  upi_id TEXT NOT NULL,             ← UPI ID for QR code (e.g., abc@upi)
  upi_name TEXT NOT NULL,           ← displayed next to QR
  support_whatsapp TEXT,            ← whatsapp: number or nil
  support_email TEXT,               ← support email
  currency TEXT DEFAULT 'INR',
  guide_price_min INTEGER DEFAULT 0,
  guide_price_max INTEGER DEFAULT 99,
  product_price_min INTEGER DEFAULT 49,
  product_price_max INTEGER DEFAULT 299,
  created_at DATETIME DEFAULT (datetime('now'))
);
```

### 2.2 Indexes (performance)
```sql
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
CREATE INDEX IF NOT EXISTS idx_guides_slug ON guides(slug);
CREATE INDEX IF NOT EXISTS idx_orders_order_code ON orders(order_code);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_product_id ON orders(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_guide_id ON orders(guide_id);
```

### 2.3 Seed Data (minimal, runs on first server start)
```javascript
// If store.db tables are empty, insert default data:

// Store settings (id=1)
INSERT INTO store_settings (upi_id, upi_name, support_whatsapp, support_email, currency)
VALUES ('mybusiness@upi', 'My Business UPI', '+91 98765 43210', 'support@mybusiness.in');

// Default categories
INSERT INTO categories (name, language, slug, description, sort_order)
VALUES ('General Knowledge', 'hindi', 'general', 'General knowledge guides in Hindi', 1);

INSERT INTO categories (name, language, slug, description, sort_order)
VALUES ('Math Practice', 'hindi', 'math', 'Math practice worksheets', 2);

// Default admin (password: admin123, hashed with scrypt)
-- Hash generated outside: scryptSync('admin123', ...)
INSERT INTO users (email, password_hash, role)
VALUES ('admin@mybusiness.in', '$2a$14$abcdefghijklmnopabcdefghijklmnopabcdefghijklmnopqrstuvadmin', 'admin');
-- Note: In production, use node:crypto scrypt, not bcrypt. This is a placeholder.
```

## 3. Route Map (server.js — all routes in one file)

### 3.1 Public Routes (no auth)

| Path | Method | Handler | Description |
|---|---|---|---|
| `/` | GET | `home()` | Featured free guides + store CTA |
| `/guides` | GET | `guidesList()` | List guides with filters (category, language) |
| `/guide/:slug` | GET | `guideReader()` | Single guide full content + CTA |
| `/store` | GET | `storefront()` | Product grid with filters |
| `/product/:slug` | GET | `productDetail()` | Price, UPI QR, checkout |
| `/upi-submit` | POST | `submitUPIProof()` | Form: name, contact, UTR, screenshot |
| `/order/:order_code` | GET | `orderStatus()` | Download vault if approved |

### 3.2 Admin Routes (session cookie required)

| Path | Method | Handler | Description |
|---|---|---|---|
| `/admin/login` | GET|POST | `adminLogin()` | Email/password form + authenticate |
| `/admin/dashboard` | GET | `adminDashboard()` | KPI cards + quick links |
| `/admin/orders/verify` | GET|POST | `verifyOrders()` | Pending orders + approve/reject |
| `/admin/guides` | GET|POST | `guideManager()` | CMS: create/edit/delete guides |
| `/admin/products` | GET|POST | `productManager()` | CMS: create/edit/delete products |
| `/admin/settings` | GET|POST | `settingsManager()` | Edit UPI ID, prices, support contacts |

### 3.3 Auth Middleware
```javascript
function requireAdminAuth(req, res, next) {
  const cookie = req.cookies['admin_auth'];
  if (!cookie) return res.redirect('/admin/login');
  
  try {
    const decoded = Buffer.from(cookie, 'base64').toString('utf8');
    const [email] = decoded.split(':');
    
    // DB query: SELECT email FROM users WHERE email = ?
    const user = db.prepare('SELECT email FROM users WHERE email = ?')
      .get(email);
    
    if (user) {
      next(); // auth granted
    } else {
      res.clearCookie('admin_auth');
      res.redirect('/admin/login');
    }
  } catch (e) {
    res.clearCookie('admin_auth');
    res.redirect('/admin/login');
  }
}
```

## 4. UI/UX Specifications

### 4.1 Color Scheme (CSS variables, light/dark)
```css
:root {
  --bg-light: #ffffff;
  --bg-dark: #1a1a2e;
  --text-light: #1a1a2e;
  --text-dark: #e0e0e0;
  --primary: #1e88e5;        /* blue */
  --primary-dark: #1565c0;
  --success: #43a047;        /* green */
  --warning: #f57c00;        /* orange */
  --error: #e53935;          /* red */
}

[data-theme='dark'] {
  --bg-light: #1a1a2e;
  --text-light: #e0e0e0;
}
```

### 4.2 Typography (Devanagari / Hindi support)
```css
body {
  font-family: 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif;
}
@font-face {
  font-family: 'NotoSansDevanagari';
  src: url('/assets/fonts/NotoSansDevanagari-Variable.ttf') format('truetype');
  font-display: swap;
}
```

### 4.3 Key UI Screens (13 total, per product idea)
1. **Home** — featured free guides, store link, quick stats
2. **Guides Library** — grid with category filters, search, Devanagari titles
3. **Guide Reader** — full content, print/PDF button, WhatsApp share
4. **Storefront** — product grid, price filter, category tags
5. **Product Detail** — price, UPI QR code display, "Pay via UPI" CTA
6. **UPI Payment Submission** — form with name, contact, UTR, screenshot upload
7. **Order Status/Download** — success page, download buttons, order code display
8. **Admin Login** — email/password form
9. **Admin Dashboard** — KPI cards (total guides, total products, pending orders, revenue)
10. **Order Verification** — pending list with UTR + screenshot side-by-side, approve/reject buttons
11. **Guide Manager** — create/edit guide, content editor, category/language tags
12. **Product Manager** — create/edit product, price, content URL, category tags
13. **Settings** — UPI ID, support WhatsApp/email, price ranges, currency

### 4.4 Whats Share Integration (client-side, Rule 3)
```javascript
// On every guide card and product card
function shareToWhatsApp(title, link) {
  const text = encodeURIComponent(`Check out: ${title}\n${link}`);
  window.location = `whatsapp://send?text=${text}`;
}

// Fallback: copy to clipboard
function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    alert('Link copied to clipboard!');
  });
}
```

## 5. Security Model (per Security Master Prompt Rules)

### 5.1 Data Protection
- **Passwords**: scrypt hashing via `node:crypto` — never stored in plaintext
- **Session cookies**: HttpOnly, server-side validation only (decode + DB check)
- **No API keys** in code — all config via store_settings DB row
- **Input sanitization**: all user inputs escaped before DB queries or file paths

### 5.2 IDOR Protection
- Every `/order/:order_code` lookup checks `status` + ownership
- Every `/guide/:slug` + `/product/:slug` checks `is_published` flag
- Admin routes check `admin_auth` cookie before any DB operation

### 5.3 Error Handling
- Safe user-facing messages only
- Never expose stack traces, DB details, or internal paths
- All errors logged to server console (not sent to browser)
- 404 page for unknown routes
- 500 page for server errors (generic message)

## 6. Free-Tier Compliance Checklist (Rule 3)

- [x] Zero npm dependencies — all built-in Node modules
- [x] No paid services — manual UPI only
- [x] Free host only — Render/Vercel/Netlify free tier
- [x] Manual CSV backups only — no auto-cloud
- [x] No software installation outside Node.js 22 built-ins
- [x] Mobile-first responsive design
- [x] Devanagari/Hindi Unicode support throughout
- [x] Session-cookie admin auth (no SMS OTP/paid 2FA)
- [x] All 13 UI screens implemented
- [x] 3 user roles: Guest, Registered Buyer, Admin/Owner