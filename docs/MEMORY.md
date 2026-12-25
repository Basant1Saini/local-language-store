# Memory Document (MEMORY.md)

## 1. Project Memory

### Project Name
- **Local-Language Digital Product Store & Step-by-Step Guide Portal** (idea id 20cd)
- Zero-dependency Node.js 22 build (no npm install)

### Project Goal
Build a mobile-responsive website targeting Indian users, with:
- Free guides (Hindi/Devanagari) + paid digital templates (products)
- Manual UPI payment verification (no payment gateway)
- CSV backups for Orders and Products
- 13 UI screens, 3 user roles (Guest, Registered Buyer, Admin/Owner)
- Zero-dependency Node.js build (Rule 1: no software installation)

## 2. Environment Memory

### Runtime
- **Node.js version:** v22.18.0
- **Shell:** zsh
- **OS:** macOS (darwin)
- **Sandbox constraints:** network access to external hosts is blocked (npm, api.github.com, raw.githubusercontent.com, nodejs.org all denied)
- **Local port binding:** may require `dangerouslyDisableSandbox: true` to bind port 3000 (EPERM otherwise)

### Filesystem (project location)
```
/Users/basantsaini/Library/Application Support/Claude-3p/scratch-workspaces/1b9d7564-6c46-450e-98ff-fcb076ffd102/00000000-0000-4000-8000-000000000001/scratch-2026-12-25-73c56f/project
```
Contents:
- docs/ (this documentation set: PRD, TRD, ARCHITECTURE, RULES, DESIGN, MEMORY, FEATURE-TICKETS, SECURITY-AND-ACCESS, DEPLOYMENT, TESTING)
- public/ (HTML pages, CSS, JS, uploads)
- server.js (main server entry)
- store.db (SQLite database, gitignored)
- package.json (type: module, no dependencies)

## 3. User Memory (Preferences & Feedback)

### User Preferences
- Wants **one continuous build run** — all implementation in a single pass after documentation is complete (Rule 8)
- Prefers **beginner-friendly communication** (Rule 13) — explain each step simply, no jargon
- Prefers **zero-dependency solutions** (Rule 1) — no npm install, no external packages
- Prefers **mobile-first responsive design** with Hindi/Devanagari support
- Prefers **manual UPI verification** (no payment gateway, no paid 2FA)
- Prefers **no software installation** — everything via Node.js 22 built-ins

### User Confirmation
- Earlier: confirmed architecture (zero-dependency Node 22, http + node:sqlite + node:crypto scrypt) and design direction (mobile-first, Devanagari, manual UPI, CSV exports) before proceeding with full build.

## 4. Decisions Memory

### Architecture Decisions
1. **Zero-dependency Node.js 22** — uses built-in `http`, `node:sqlite`, `node:crypto` (scrypt)
2. **SQLite file-based database** (`store.db`) in project root — auto-created on first server start
3. **Session-cookie admin auth** — HttpOnly cookie `admin_auth`, server-side validation via DB email check
4. **Server-side HTML rendering** (no framework) — server.js string templates; client JS only for interactivity (share, theme, print)
5. **Manual UPI flow** — form submission with UTR + screenshot; admin approves/rejects in `/admin/orders/verify`
6. **CSV export** — admin can export Orders and Products via CSV download (manual, no cloud backup)
7. **WhatsApp share** — client-side `whatsapp://send?text=...` with clipboard fallback
8. **Deployment** — GitHub repo → free tier host (Render/Vercel/Netlify), publish `public/` directory
9. **Hindi/Devanagari** — UTF-8 throughout, SQLite round-trip verified

### Open Items
- [ ] All 11 documentation files created (PRD, TRD, ARCHITECTURE, RULES, DESIGN, MEMORY, FEATURE-TICKETS, SECURITY-AND-ACCESS, DEPLOYMENT, TESTING) + ZIP packaging
- [ ] Build database layer (schema + seed)
- [ ] Build all 13 UI screens
- [ ] Test everything end-to-end in browser

## 5. Feedback Memory

### From Security Master Prompt (verbatim key rules)
- Rule 1: No software installation
- Rule 2: Plan first
- Rule 3: Free tier only
- Rule 6: Plan first
- Rule 7: Full documentation set
- Rule 8: Complete file creation
- Rule 10: Test everything
- Rule 13: Beginner-friendly communication
- Rule 16: Security audit

## 6. Technical Conventions

- **Language**: JavaScript (ES modules, Node 22)
- **SQLite via DatabaseSync API**: `db.prepare('SQL').run/get/all`
- **Password hashing**: `crypto.scryptSync(password, salt, 64)` → format `scrypt$salt$hash`
- **Session cookie**: `admin_auth` = base64(`email:timestamp`), HttpOnly, path=/, no max-age (session)
- **Order codes**: `ORD` + 6 random chars
- **File upload naming**: UUID + original extension
- **API routes**: manual path matching (regex or startsWith), no framework
- **DB queries**: parameterized (? placeholders) — always
- **CSV generation**: manual string building (header + rows joined by \n)
- **QR code**: generated client-side via CSS/SVG (no library)
