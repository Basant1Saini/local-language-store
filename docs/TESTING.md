# Testing Document (TESTING.md)

Per Rule 10: Test everything. All tests are manual, browser-based, using Node's built-in tools only.

## 0. How to Run Tests

```bash
cd project
node server.js
```

Then open the browser at http://localhost:3000 and follow each test. Use the browser tools to inspect pages.

## 1. Pre-Build Sanity Checks (server starts)

| Test | Command / Action | Expected |
|---|---|---|
| Node version | `node --version` | v22.x |
| Server starts | `node server.js` | Console shows "Server running on http://localhost:3000" |
| No npm needed | `npm --version` (informational) | Not required for the app |
| SQLite DatabaseSync works | Check /guides page renders guide list | Guides (seed data) shown |
| Hindi round-trip | Visit a guide page with Hindi text | Devanagari text displays correctly |

## 2. Public Page Tests

### 2.1 Home (`/`)
- [ ] Page title correct: "Local Language Store & Guide Portal"
- [ ] Featured free guides visible (4 cards max)
- [ ] Store CTA visible
- [ ] WhatsApp share button works on at least one guide card
- [ ] Mobile viewport (375px width): no horizontal scroll

### 2.2 Guides Library (`/guides`)
- [ ] All free guides listed
- [ ] Category filter: selecting "General Knowledge" shows only its guides
- [ ] Language filter works (hindi only option exists)
- [ ] Search box filters by title
- [ ] Each guide card has WhatsApp share

### 2.3 Guide Reader (`/guide/:slug`)
- [ ] Full content displayed (not just summary)
- [ ] Hindi text renders correctly (no mojibake)
- [ ] Print button triggers print dialog
- [ ] WhatsApp share includes correct link
- [ ] Unknown slug → 404 page

### 2.4 Storefront (`/store`)
- [ ] All products listed with price (₹49, ₹99, ₹199, ₹299)
- [ ] Category filter works
- [ ] Price filter works (min/max from Settings)
- [ ] Product cards have "Buy" / "View" buttons

### 2.5 Product Detail (`/product/:slug`)
- [ ] Title, description, price shown
- [ ] UPI ID shown (e.g., `abc@upi`)
- [ ] UPI QR displayed (can verify it's a QR — click to open image)
- [ ] "Pay via UPI" button visible
- [ ] Unknown slug → 404

### 2.6 UPI Submission (`/upi-submit`)
- [ ] GET shows form: name, contact (email/WhatsApp), UTR (12 digits), screenshot upload
- [ ] Submit with invalid UTR (11 digits) → form error, no DB write
- [ ] Submit with no screenshot → error
- [ ] Submit with valid UTR + image → order created (order code shown)
- [ ] Screenshot saved to /public/assets/uploads/ and path stored in DB

### 2.7 Order Status (`/order/:order_code`)
- [ ] Before approval: status=pending, message "awaiting admin verification"
- [ ] UTR masked (last 4 visible at most): check display
- [ ] After admin approval: status=approved, download buttons appear (if order was for a product/guide)
- [ ] Unknown order code → 404

## 3. Admin Tests (Admin Role)

Login credentials: `admin@mybusiness.in` / `admin123` (seed default).

### 3.1 Admin Login (`/admin/login`)
- [ ] Wrong password → "Invalid email or password"
- [ ] Wrong email → same message
- [ ] Correct credentials → redirected to /admin/dashboard, cookie set
- [ ] Direct visit to /admin/dashboard without cookie → redirected to /admin/login

### 3.2 Admin Dashboard (`/admin/dashboard`)
- [ ] KPI cards: total guides, total products, pending orders count, total revenue (sum of approved product prices)
- [ ] Counts match DB queries
- [ ] Logout link works

### 3.3 Order Verification (`/admin/orders/verify`)
- [ ] Pending order shows: customer name, contact, UTR number (full 12 digits visible to admin), payment screenshot image
- [ ] "Approve" → status becomes 'approved', order disappears from pending list
- [ ] "Reject" → status becomes 'rejected', order moves to rejected section (or shows rejected)
- [ ] Approve then customer order page shows download buttons
- [ ] Reject then customer order page shows "resubmit" prompt

### 3.4 Guide Manager (`/admin/guides`)
- [ ] Create new guide: title, content (with Hindi text), category select, language select, publish toggle
- [ ] New guide appears in /guides immediately (after reload)
- [ ] Edit guide: change title → reflected in /guides
- [ ] Delete guide: removed from /guides
- [ ] Unpublished guide: not visible in /guides but visible in admin list

### 3.5 Product Manager (`/admin/products`)
- [ ] Create new product: title, description, price (₹49-₹299 range from Settings), category, language
- [ ] New product appears in /store with correct price
- [ ] Edit price → storefront updates
- [ ] Delete product → removed from /store
- [ ] Set product price outside range → validation error (range from Settings)

### 3.6 Settings (`/admin/settings`)
- [ ] Change UPI ID → product page shows new UPI ID
- [ ] Change support WhatsApp → footer shows new number
- [ ] Change price ranges → validation on new products uses new ranges
- [ ] Save → takes effect immediately (no redeploy)

## 4. Security Tests

- [ ] XSS: enter `<script>alert(1)</script>` in guide title → page shows it as text, not executed
- [ ] SQL injection: enter `'; DROP TABLE users; --` in search box → no crash, no data loss
- [ ] IDOR: order_code of another user not accessible (orders have no user_id in this design; status is public but downloads only for approved)
- [ ] Session cookie: after logout, /admin/dashboard redirects to login
- [ ] Direct access to /admin/login with cookie still works (allowed)
- [ ] File upload with non-image (e.g., .exe) → rejected
- [ ] UTR with letters (e.g., "ABCDEF123456") → rejected (must be digits)

## 5. CSV Export Tests

- [ ] Admin Dashboard → "Export Orders CSV" → file downloads, opens in Excel/Sheets, has columns: order_code, status, utr_12_digit, customer, screenshot path, product/guide title
- [ ] "Export Products CSV" → columns: slug, title, price, category, published
- [ ] CSV values with commas/quotes are properly quoted (test with product title "Basics, Part 1")

## 6. Mobile Viewport Tests (375px)

- [ ] All public pages: no horizontal overflow (check scrollWidth <= clientWidth)
- [ ] Buttons ≥ 44px tall
- [ ] Text readable (font size ≥ 14px)
- [ ] Guide reader content wraps correctly in Hindi
- [ ] Admin pages usable on mobile (stack vertically)

## 7. End-to-End Flow Test (Primary Scenario)

1. Open home page
2. Click a free guide → guide reader shows content
3. Go to store → click first product → product detail shows UPI QR
4. Click "Pay via UPI" → form shown
5. Fill form: name "Test User", contact "test@example.com", UTR "123456789012", upload a test screenshot (any image file)
6. Submit → order code shown (e.g., ORDABC123)
7. Visit /order/ORDABC123 → status "pending", no downloads
8. Login as admin → dashboard
9. Go to /admin/orders/verify → see the pending order with screenshot
10. Click "Approve" on the order
11. Visit /order/ORDABC123 again → status "approved", download button for the purchased product appears
12. Admin clicks "Reject" on another order → customer order page shows "rejected" and resubmit prompt

## 8. Checklist Summary (Rule 8 — one continuous build)

```
[ ] server.js starts without errors
[ ] All 13 UI screens render
[ ] Admin auth works (login/logout/protected routes)
[ ] UPI flow: submit → admin approve → download available
[ ] CSV export produces valid CSV
[ ] Hindi text displays correctly everywhere
[ ] No XSS, no SQL injection, no IDOR
[ ] Mobile responsive (375px) for all pages
```
