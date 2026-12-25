# Product Requirements Document (PRD.md)

## 1. Product Overview
**Product Name:** Local-Language Digital Product Store & Step-by-Step Guide Portal  
**Category:** Mobile-responsive Website (Android mobile-first, 90% traffic via WhatsApp links/Google search), clean desktop scaling for admin  
**Target Audience:** Everyday Indian users, shopkeepers, students, beginners struggling with English tutorials  
**Primary Language:** Regional Indian languages (Hindi, Hinglish, dialects) with Unicode font rendering  
**Monetization:** Free bite-sized "How-To" guides (SEO/WhatsApp traffic) + paid ready-to-use templates (₹49–₹299: PDFs, Excel sheets, checklists)

## 2. User Roles
1. **Guest** — browse/read/submit orders, no login required
2. **Registered Buyer** — email/phone login or order tracking code; view purchases, payment status, re-download
3. **Admin / Owner** — full access to admin panel, guide/product CMS, order verification, settings

## 3. Core Features (13 Screens)
- **Home** — featured free guides, quick links to store, language selectors
- **Free Guides Library** — category/language-filtered list of free guides with cards (title, short preview, language tag, WhatsApp share button)
- **Single Guide Reader** — full guide text with Hindi/Devanagari rendering, sticky CTA to matching paid template, WhatsApp share
- **Digital Products Storefront** — category/language-filtered product grid (price, preview, "Buy" button)
- **Product Detail & Checkout** — product description, specs, price, manual UPI payment initiation
- **Manual UPI Payment & Proof Submission** — UPI QR display (from Settings), copy button, name field, email/WhatsApp number field, 12-digit UTR field, screenshot upload, submit for verification
- **Order Status & Download Vault** — Order ID (ORD-1001 format) lookup; pending/approved/rejected status; download buttons for approved templates/guides
- **Admin Login** — simple email/password form; session-cookie auth; no SMS OTP/paid 2FA
- **Admin Dashboard** — KPI cards: revenue ₹, pending verifications, total orders, published guides
- **Order Verification Panel** — UTR + screenshot side-by-side; Approve & Unlock Download / Reject buttons
- **Guide Manager CMS** — title, slug, category, language (Hindi/Hinglish/dialects), cover image, step-by-step editor (rich text with Devanagari support), related product link (optional)
- **Product Manager** — add/edit products (title, price ₹49-₹299, category, language, cover, file URL for PDF/Excel/checklist)

## 4. Database Schema (per user specification)
- **Users/Admins** — id, name, email, password_hash, role, created_at
- **Categories** — id, name, slug, description, language
- **Guides** — id, title, slug, category_id, language, cover_image, content (step-by-step rich text), created_at
- **Products** — id, title, price (₹49-₹299), category_id, language, cover_image, file_url (storage path), created_at
- **Orders** — id, user_id, order_code (ORD-1001 format), utr_number, payment_screenshot_url, status (pending/approved/rejected), buyer_email, buyer_whatsapp, created_at, approved_at
- **StoreSettings** — id, store_name, upi_id, upi_qr_image_url, support_whatsapp_number, currency (INR), created_at

## 5. Key Workflows
### Manual UPI Verification Flow
1. Customer selects product/guide → proceeds to checkout
2. Customer sees UPI QR image (from Settings) + copy UPI ID
3. Customer pays via any UPI app (PhonePe, Google Pay, Paytm)
4. Customer returns to app, enters: name, email/WhatsApp number, 12-digit UTR, uploads screenshot
5. Customer submits for verification
6. Admin sees submission in Order Verification Panel: UTR + screenshot side-by-side
7. Admin clicks "Approve & Unlock Download" → order status → approved, download vault unlocks
8. OR Admin clicks "Reject" → order status → rejected, customer notified, fields clear for re-submission

### Admin Login / Session Auth
- Simple email/password form (no SMS OTP, no paid 2FA)
- On successful login, set session cookie; on logout, clear cookie
- Password hashing via node:crypto scrypt (built-in, zero dependencies)

### File Updates (admin edits)
- Admin replaces file URLs in the project folder; changes visible immediately on next page load
- No redeploy needed for content/file changes

## 6. Design & UX Requirements
- **Mobile-first** — clean, fast-loading for low-end Android phones, slow data (≤2G friendly)
- **Devanagari/Hindi typography** — high readability, Unicode-safe fonts throughout
- **WhatsApp Share buttons** — prominent on every guide and product card
- **No popups, no dark patterns, no unnecessary animations**
- **Clean desktop scaling** — admin panels work on larger screens
- **High-readability typography** — base font size ≥16px, line-height ≥1.5, sufficient contrast

## 7. Free-Tier Constraints (Rule 3)
- All build → deploy → host → use on free tiers only
- Zero npm dependencies (sandbox blocks registry.npmjs.org, api.github.com, raw.githubusercontent.com)
- Node 22 built-in modules only: `http`, `node:sqlite`, `node:crypto`
- Free static/serverless host: GitHub → Render/Vercel/Netlify free tier (detailed in DEPLOYMENT.md)
- Manual CSV export backups (no automatic/cloud backup services)

## 8. Technical Stack (zero-dependency)
- **Runtime:** Node.js v22.18.0 (verified working with `node:sqlite` and Hindi/Devanagari Unicode round-trip)
- **Server:** Built-in `http` module, zero external dependencies
- **Database:** `node:sqlite` DatabaseSync (file-based SQLite, `store.db` alongside server code)
- **Password Hashing:** `node:crypto` scrypt (built-in, bcrypt-free)
- **Frontend:** Vanilla JS, HTML5, CSS3 (mobile-first responsive), no frameworks
- **Deployment:** GitHub repo → free static host (Render/Vercel/Netlify free tier)
- **No external APIs** required for core functionality (manual UPI verification only)

## 9. Out of Scope (per Rules 1-3, 6-10)
- No paid payment gateways (manual UPI only)
- No app install required (web app only, mobile-responsive)
- No SMS OTP, no paid 2FA (simple email/password auth)
- No auto-updates via npm (zero-dependency build)
- No dark patterns, no popups, no unnecessary animations

## 10. Success Metrics
- Site loads on low-end Android phones on 2G/3G
- Hindi/Devanagari text renders correctly round-trip through SQLite
- Admin can verify UPI payments and unlock downloads
- All 13 screens functional with 3 user roles
- Zero npm install required; full build runs on any Node 22 machine