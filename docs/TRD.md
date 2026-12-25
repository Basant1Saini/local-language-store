# Technical Requirements Document (TRD.md)

## 1. Architecture Overview
**Zero-dependency Node.js 22 build** using only built-in modules. No npm install ever required.

### Server Architecture
- **Runtime:** Node.js v22.18.0 (os: darwin, zsh shell)
- **HTTP Server:** Built-in `http` module — creates server on port 3000 (configurable)
- **Database:** `node:sqlite` DatabaseSync — in-memory or file-based (`store.db`)
- **Password Hashing:** `node:crypto` scrypt — built-in, bcrypt-free
- **No external servers needed** — everything runs in-process

### Directory Structure
```
/project/
  /public/              ← served to all visitors
    index.html
    /assets/           ← CSS, JS, images
  /docs/               ← documentation (this dir)
    PRD.md
    TRD.md
    ARCHITECTURE.md
    RULES.md
    DESIGN.md
    MEMORY.md
    FEATURE-TICKETS.md
    SECURITY-AND-ACCESS.md
    DEPLOYMENT.md
    TESTING.md
  /server/              ← server.js (main entry point)
    store.db             ← SQLite database file (auto-created)
  package.json           ← empty (no dependencies), type: module
```

### Key Design Decisions
1. **Single-file server** — all routes in server.js, zero framework overhead
2. **File-based SQLite** — `store.db` lives in project root, no separate DB server needed
3. **Session cookies** — simple HttpOnly cookie for admin auth, signed with scrypt-derived key
4. **Static serving** — `public/` directory served as-is; `/server/` files never exposed to visitors
5. **Admin file edits** — admin replaces files in `/public/` and `/server/`; changes visible on next page load

## 2. API Endpoints (all GET/POST within single HTTP server)

### Public Routes (no auth required)
| Endpoint | Method | Description |
|---|---|---|
| `/` | GET | Home page — featured free guides, store link |
| `/guides` | GET | Free Guides Library — list with filters |
| `/guide/:slug` | GET | Single Guide Reader — full content + CTA |
| `/store` | GET | Digital Products Storefront — product grid |
| `/product/:slug` | GET | Product Detail & Checkout — price, UPI QR |
| `/upi-submit` | POST | Manual UPI Payment & Proof Submission |
| `/order/:order_code` | GET | Order Status & Download Vault |

### Admin Routes (session cookie required)
| Endpoint | Method | Description |
|---|---|---|
| `/admin/login` | GET|POST | Login form; authenticate email/password |
| `/admin/dashboard` | GET | Admin Dashboard — KPI cards |
| `/admin/orders/verify` | GET|POST | Order Verification Panel — UTR+screenshot |
| `/admin/guides` | GET|POST | Guide Manager CMS |
| `/admin/products` | GET|POST | Product Manager |
| `/admin/settings` | GET|POST | Store Settings (UPI QR, support WhatsApp) |

### Auth Flow
- **Login:** POST `/admin/login` with `{email, password}` → if match, set session cookie `admin_auth=base64(scrypt:email:password)` → redirect to `/admin/dashboard`
- **Logout:** Clear session cookie
- **Protected routes:** check `admin_auth` cookie value against stored hash (scrypt of email + submitted password)

### Database Queries (all via node:sqlite DatabaseSync)
- **Users:** `SELECT * FROM users WHERE email=?` → verify scrypt hash
- **Orders:** `SELECT * FROM orders WHERE order_code=?` → check status
- **Guides/Products:** category/language filtering via `WHERE category_id=? AND language=?`
- **StoreSettings:** single-row `SELECT * FROM store_settings WHERE id=1`

## 3. Data Flow — Manual UPI Verification
1. Customer visits `/product/:slug` → sees price ₹49-₹299, UPI QR (from Settings DB row), "Pay via UPI" button
2. Customer clicks → sees UPI ID + QR image; instructed to pay via any UPI app
3. Customer pays, then submits form at `/upi-submit` with: `{name, email_or_whatsapp, utr_12_digit, screenshot_file}`
4. Form data stored in `orders` table: `status=pending`, `utr_number`, `payment_screenshot_url` (path where screenshot saved)
5. Admin visits `/admin/orders/verify` → sees pending orders with UTR + screenshot side-by-side
6. Admin clicks "Approve & Unlock Download" → `UPDATE orders SET status='approved', approved_at=now WHERE order_code=?`
7. Customer visits `/order/:order_code` → status=approved → download buttons appear for templates/guides
8. OR Admin clicks "Reject" → `UPDATE orders SET status='rejected'` → customer notified, form clears for re-submission

## 4. Admin Authentication Flow
1. Admin visits `/admin/login` → sees email/password form
2. Submits `{email, password}` → server computes `scrypt(password, salt=salt_from_email)` using `node:crypto`
3. If hash matches stored hash for that email → set cookie `admin_auth=BASE64(email:timestamp)` → redirect to `/admin/dashboard`
4. On each protected route → check cookie exists + email matches stored user record
5. Logout → clear cookie

## 5. File Storage & Updates
- **Product/guide files:** stored at `/project/public/assets/uploads/` with safe filenames (UUID + original extension)
- **Screenshot uploads:** same directory, path saved in `orders.payment_screenshot_url`
- **Admin replaces files** in `/project/public/assets/uploads/` → next page load picks up new files
- **No redeploy needed** for content or file changes (edit file → immediate effect)
- **CSV export:** admin clicks "Export Orders as CSV" or "Export Products as CSV" → generates and downloads CSV from current DB state

## 6. Devanagari / Hindi Support
- **Fonts:** system fonts with Devanagari support (Noto Sans Devanagari, or fallback chain)
- **SQLite round-trip:** verified Hindi text (`hindi हिन्दी ✓`) stored and retrieved correctly via `node:sqlite` DatabaseSync
- **All text fields** (guide content, product descriptions, categories, languages) support Unicode
- **No encoding issues** — UTF-8 throughout (Node 22 default, SQLite with `PRAGMA encoding='UTF-8'`)

## 7. WhatsApp Share Integration
- **Share button on every guide card and product card**
- **Click handler:** `whatsapp://send?text=URL-encoded(title + preview + link)`
- **Fallback:** if WhatsApp not installed, copy link to clipboard
- **No external API calls** — pure client-side URL construction

## 8. Free-Tier Compliance (Rule 3)
- **Zero npm dependencies** — all code uses built-in Node modules only
- **No paid services** — manual UPI only, no payment gateway
- **Free host only** — GitHub repo → Render/Vercel/Netlify free tier (DEPLOYMENT.md details)
- **Manual CSV backups** only — no automatic cloud backup
- **All build → deploy → host → use** on free tiers

## 9. Security (per Security Master Prompt)
- **No secrets in code** — passwords hashed via scrypt, no API keys needed
- **Session cookies** — HttpOnly, server-side validation only
- **No privilege escalation** — admin routes check cookie + verify role from DB
- **IDOR protection** — every order/guide/product lookup checks `user_id` or `admin_auth` ownership
- **Input validation** — all user inputs sanitized before DB queries or file paths
- **Error handling** — safe messages only, never stack traces or DB details to visitor

## 10. Deployment (Rule 3 free-tier)
- **GitHub repo** with `server.js`, `public/`, `docs/`, `store.db` (gitignored)
- **Free host:** Render/Vercel/Netlify free tier — connect repo, set build command `echo "skip"` (no build needed, static files), set publish directory `public/`
- **Custom domain:** optional, free-tier SSL via Let's Encrypt
- **DNS:** A record → host provider, or use free subdomain (*.render.com, *.vercel.app, *.netlify.app)
- **Rollback:** git push previous commit if needed (free host retains full git history)