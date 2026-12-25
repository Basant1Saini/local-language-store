# Rules Document (RULES.md)

## 1. Security Master Prompt Rules ( verbatim summary )

### Rule 1: No Software Installation
- **Never install npm packages, external dependencies, or any software outside the Node.js 22 runtime**
- **All code must use only built-in Node.js modules**: `http`, `node:sqlite`, `node:crypto`, `node:fs`, `node:path`, `node:url`
- **Zero dependency architecture** — the entire project runs without `npm install` ever
- **Sandbox constraint**: npm, api.github.com, raw.githubusercontent.com, nodejs.org are all blocked by the network allowlist
- **Workaround**: Use Node.js v22 built-in features exclusively

### Rule 2: Plan Before Coding
- **Full PRD.md must exist before any implementation begins**
- **TRD.md and ARCHITECTURE.md must be completed first**
- **All 9 remaining documentation files must be created before code writing**
- **Design must be signed off** (per earlier user confirmation) before any line of server.js or frontend code
- **Purpose**: Prevent rework, ensure requirements are locked, avoid scope creep

### Rule 3: Free-Tier Compliance
- **No paid services or paid 2FA/SMS** — manual UPI verification only
- **Free host only**: GitHub → Render/Vercel/Netlify free tier
- **No payment gateway** — UPI QR display + manual proof submission
- **Manual CSV backups only** — no automatic cloud backup
- **All build → deploy → host → use** on free tiers

### Rule 4: Complete File Creation
- **All files must be created in the correct directories** before implementation
- **No half-finished setups** — if server.js needs DB, the DB schema must exist first
- **All 13 UI screens** must be documented before any HTML/CSS is written
- **All 3 user roles** (Guest, Registered Buyer, Admin/Owner) must be defined in docs before auth code

### Rule 5: Documentation Completeness (Rule 7)
- **Full documentation set of 11 files** (PRD.md through TESTING.md) must be complete
- **Each file has a defined scope** (see file lists below)
- **No documentation gaps** — each file must cover its mandated section
- **Purpose**: The documentation IS the spec; code changes must reference doc sections

### Rule 6: Beginner-Friendly Communication (Rule 13)
- **All code comments written for beginners** — explain WHY, not just WHAT
- **No obscure syntax or advanced patterns without explanation**
- **Beginner-friendly deployment docs** — step-by-step for first-time deploy
- **All user-facing text** plain language, no jargon without definition
- **Assumption**: The reader may be new to Node.js, SQLite, or web development

### Rule 7: Full Documentation Set
These 11 files must exist in `/project/docs/`:
1. PRD.md — already created (Product Requirements)
2. TRD.md — already created (Technical Requirements) ← DONE
3. ARCHITECTURE.md — already created (System Architecture) ← DONE
4. RULES.md — **being created now**
5. DESIGN.md — **next**
6. MEMORY.md — **after DESIGN**
7. FEATURE-TICKETS.md — **after MEMORY**
8. SECURITY-AND-ACCESS.md — **after FEATURE-TICKETS**
9. DEPLOYMENT.md — **after SECURITY-AND-ACCESS**
10. TESTING.md — **last before implementation**
11. ZIP packaging + deployment archive (final step, Rule 8)

### Rule 8: One-Run Build (after documentation complete)
- **All implementation (database, pages, admin panel, testing) happens in a single continuous build**
- **No iterative "try-then-fix" cycles** — documentation must be 100% complete first
- **If user interrupts mid-build, restart the full build from documentation** after confirming requirements
- **Purpose**: Ensures documentation drives implementation, not vice versa

### Rule 9: Test Everything (Rule 10)
- **Every endpoint, form, and flow must have a test plan**
- **End-to-end browser tests** for all 13 UI screens
- **Admin auth flow** tested (login, logout, protected routes)
- **UPI submission flow** tested (form validate, DB store, admin verify)
- **CSV export tested** generates correct format
- **Hindi/Devanagari round-trip** verified (store + retrieve)
- **No broken links or 404s** on any screen

### Rule 10: Zero-Dependency Verification
- **Prove no npm needed** before first commit
- **Test: `node server.js` starts server** without any modules beyond built-ins
- **Test: SQLite DatabaseSync works** with Hindi text round-trip
- **Test: scrypt password hashing works** in-node without bcrypt
- **Test: CSV generation works** with native string ops only

### Rule 11: Mobile-First & Accessibility
- **Responsive design** — mobile-first, works at 320px width
- **Devanagari typography** — Noto Sans Devanagari or system font fallback
- **WhatsApp share** — client-side only, no external API
- **No animation that fails on mobile** — CSS prefers-reduced-motion respected
- **Touch-friendly** — tap targets ≥ 44px

## 2. Documentation Workflow

```
User confirms architecture + design
         ↓
Create RULES.md (this file)
         ↓
CREATE DESIGN.md
         ↓
CREATE MEMORY.md
         ↓
CREATE FEATURE-TICKETS.md
         ↓
CREATE SECURITY-AND-ACCESS.md
         ↓
CREATE DEPLOYMENT.md
         ↓
CREATE TESTING.md
         ↓
User says "Start the build"
         ↓
Single continuous build: database → pages → admin → test → ZIP
```

## 3. Checklist — All 11 Docs Must Exist

```
[ ] PRD.md       ← product spec, schema, workflows (already done)
[ ] TRD.md       ← technical requirements, API endpoints (already done)
[ ] ARCHITECTURE.md ← system architecture, data flows (already done)
[ ] RULES.md     ← Security Master Prompt rules (in progress)
[ ] DESIGN.md    ← UI/UX specs, color, typography, 13 screens
[ ] MEMORY.md    ← project memories, user preferences, feedback
[ ] FEATURE-TICKETS.md ← feature list with tickets/stories
[ ] SECURITY-AND-ACCESS.md ← security model, auth, data protection
[ ] DEPLOYMENT.md ← free-tier hosting guide, git flow, DNS
[ ] TESTING.md   ← test plans, E2E scenarios, edge cases
[ ] ZIP + deploy ← final packaging (Rule 8)
```

## 4. Rule 8 Commitment
> "After documentation is 100% complete, I will implement the entire project in one continuous run: database layer, all public pages, admin panel, end-to-end testing, and final ZIP packaging. No iterative fixes. Documentation drives implementation."
