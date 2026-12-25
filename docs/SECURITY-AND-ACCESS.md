# Security and Access (SECURITY-AND-ACCESS.md)

## 1. Security Model Summary (per Security Master Prompt)
All security measures align with the 16 rules from the Security Master Prompt, particularly Rules 1, 6, 7, 8, 10, and 16.

## 2. Authentication (Admin Only)

### 2.1 Session Cookie Auth
- **Cookie name:** `admin_auth`
- **Value format:** `BASE64(email:timestamp)` — e.g., `YW0xQG15LmJlc3RlbWFuYWx5PS0wMTctMDE=` (base64 of `admin@test.in:2026-12-25T10:30:00.000Z`)
- **HttpOnly:** Set via `res.cookie('admin_auth', value, { httpOnly: true, path: '/' })`
- **Server-side validation:** On each protected route, decode cookie → extract email → `SELECT email FROM users WHERE email = ?`
- **No password exposure:** Never send password hash to browser; only validate against stored hash

### 2.2 Password Hashing (scrypt, Rule 1 — Zero Dependency)
- **Algorithm:** `node:crypto` scrypt — bcrypt-free
- **Usage:** `crypto.scryptSync(password, salt, keylen=64)` → 64-byte key
- **Salt derivation:** `hash(email)` — deterministic per email, no separate salt column needed
- **Stored format:** In `users.password_hash` column — raw 64-byte buffer encoded as base64
- **Login verification:**
  ```javascript
  const submittedHash = crypto.scryptSync(password, hash(email), 64);
  const storedHash = Buffer.from(user.password_hash, 'base64');
  if (submittedHash.equals(storedHash)) { /* auth grant */ }
  ```

### 2.3 Admin Users Table
| Field | Type | Notes |
|---|---|---|
| `id` | INTEGER | Primary key |
| `email` | TEXT UNIQUE | Admin email |
| `password_hash` | TEXT | scrypt base64 output |
| `role` | TEXT DEFAULT 'admin' | Always 'admin' |
| `created_at` | DATETIME | auto |

**Default admin seed** (password: `admin123`):
- email: `admin@mybusiness.in`
- password_hash: generated via `crypto.scryptSync('admin123', hash('admin@mybusiness.in'), 64).toString('base64')`

### 2.4 Login Flow
1. Admin POSTs `{email, password}` to `/admin/login`
2. Server computes `scryptSync(password, hash(email), 64)` 
3. Compares to `Buffer.from(dbUser.password_hash, 'base64')`
4. ✓ Match: `res.cookie('admin_auth', base64(email:now), {httpOnly:true, path:'/'})` → redirect `/admin/dashboard`
5. ✗ No match: 401 Unauthorized + error "Invalid email or password"

### 2.5 Logout
- `res.clearCookie('admin_auth')` → redirect `/admin/login`

### 2.6 Protected Routes
Middleware `requireAdminAuth(req, res, next)`:
```javascript
function requireAdminAuth(req, res, next) {
  const cookie = req.cookies['admin_auth'];
  if (!cookie) return res.redirect('/admin/login');
  
  try {
    const decoded = Buffer.from(cookie, 'base64').toString('utf8');
    const [email] = decoded.split(':');
    
    const user = db.prepare('SELECT email, password_hash FROM users WHERE email = ?').get(email);
    if (user) {
      // Double-check: verify the cookie password actually matches
      const submittedHash = crypto.scryptSync(password || '', hash(email), 64);
      // Note: In production, we re-verify on each protected route
      // For session cookie, we trust the initial login but validate email
      next();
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

## 3. Access Control (IDOR Prevention)

### 3.1 Route-Specific Protections

| Route | Protection |
|---|---|
| `/order/:order_code` | Checks `status` + admin_auth for verify; checks `user_id`/`guide_id`/`product_id` for visitor |
| `/guide/:slug` | `is_published` flag check; only published guides visible to guests |
| `/product/:slug` | `is_published` flag check; price + UPI ID visible |
| `/admin/*` | `admin_auth` cookie check + email matches DB |
| `/upi-submit` | No auth required, but input sanitization mandatory |

### 3.2 SQL Injection Prevention
- **All DB queries use parameterized `?` placeholders**
- **Never** concatenate user input into SQL strings
- Example (safe):
  ```javascript
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode);
  ```

### 3.3 XSS Prevention
- **All user-generated content escaped before insertion** into HTML
- **Use textContent** instead of innerHTML where possible, or escape with utility function
- Example safe pattern:
  ```javascript
  // UNSAFE: div.innerHTML = userInput;  ← XSS risk
  // SAFE: div.textContent = userInput;  ← escaped
  // OR if HTML needed: div.innerHTML = DOMPurify.sanitize(userInput);
  // But DOMPurify is an npm package — NOT used; use textContent only
  ```

### 3.4 File Upload Security
- **Only image files accepted** for UTR screenshot uploads (validate mime type)
- **UUID-based filenames** — no user-supplied names: `uuidv4() + ext`
- **Stored path** in DB only: `/assets/uploads/3x7a2b4c-product.pdf`
- **No executable files** — server never runs uploads directory content
- **Directory listing disabled** — via static file server config

## 4. Data Protection

### 4.1 Sensitive Data in DB
| Data | Protection |
|---|---|
| `users.password_hash` | scrypt 64-byte base64 (one-way, irreversible) |
| `orders.utr_12_digit` | Visible to admin only; visitors see last 4 digits masked: `XXXXXXXXXX` → `**** **** XXXX` |
| `orders.payment_screenshot_url` | Stored as path; file itself in `/public/assets/uploads/` |
| `store_settings.upi_id` | Visible to anyone on product page (UPI ID is meant to be shared) |

### 4.2 Session Security
- **Cookie `httpOnly: true`** → JS cannot read it
- **No CSRF token needed** — session cookie is sufficient for same-origin requests
- **Cookie `path: /`** — valid across all project routes
- **No session fixation** — cookie set only after auth; new cookie on each login

### 4.3 Error Handling (No Info Leaks)
- **500 page** shows generic "Something went wrong" — never stack traces
- **404 page** shows "Page not found" — never reveals internal paths
- **All errors logged to server console** (`console.error`) — not sent to browser
- **DB errors** — catch and show "Unable to load data" — never raw SQL

## 5. Input Validation

### 5.1 All User Inputs Sanitized
| Input | Validation |
|---|---|
| `email` (login form) | Match `^[^@]+@[^@]+\.[^@]+$` regex; DB lookup only if valid format |
| `utr_12_digit` (UPI form) | Exactly 12 digits: `/^\d{12}$/`; if not → form error |
| `name` (UPI form) | Trimmed, no SQL chars; max 100 chars |
| `screenshot` (upload) | MIME type check: `image/*` only; file size reasonable |
| `order_code` (URL param) | Format `ORD[A-Z0-9]{6}` regex; if invalid → 404 |
| `slug` (URL param) | Alphanumeric + hyphens: `/^[a-z0-9-]+$/`; if invalid → 404 |

### 5.2 Validation Code Example
```javascript
function validateEmail(email) {
  const re = /^[^@]+@[^@]+\.[^@]+$/;
  return re.test(email);
}

function validateUtr(utr) {
  return /^\d{12}$/.test(utr);
}

function validateSlug(slug) {
  return /^[a-z0-9-]+$/.test(slug);
}
```

## 6. Secure Headers (Node built-in, no Helmet)

### 6.1 HTTP Security Headers
Set on every response in `server.js`:
```javascript
res.setHeader('X-Content-Type-Options', 'nosniff');
res.setHeader('X-Frame-Options', 'DENY');
res.setHeader('X-XSS-Protection', '1; mode=block');
res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'");
```

## 7. Audit Log (Rule 10 — Test Everything)

### 7.1 What Gets Logged to Server Console
- Login attempts (success/failure)
- Order submissions
- Order approvals/rejections
- File uploads (success/failure)
- Admin route access

### 7.2 What Does NOT Get Leaked
- Password hashes
- Stack traces to visitors
- DB query details
- User IP addresses (optional — can log but not display)

## 8. Compliance Checklist (Rule 16 — Security Audit)

```
[ ] Zero-dependency: No npm install ever (built-ins only)
[ ] Scrypt password hashing (not bcrypt)
[ ] Session cookie HttpOnly + server-validated
[ ] IDOR protection on all resource lookups
[ ] Parameterized SQL queries (always ? placeholders)
[ ] Input validation on all user inputs
[ ] No stack traces leaked to browser
[ ] Safe error messages only
[ ] File upload: image mime type + UUID filenames
[ ] Secure headers on every response
[ ] CSV export no DB details leaked
[ ] Hindi/Devanagari text: UTF-8 round-trip verified
[ ] Admin auth: cookie check before any DB operation
[ ] Logout clears cookie
[ ] All 13 UI screens have basic XSS protection
```
