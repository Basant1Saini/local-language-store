# Deployment Guide (DEPLOYMENT.md)

Beginner-friendly, step-by-step. Total cost: **₹0** (all free tiers).

## 0. What You Need First
- A computer with Node.js 22 installed (check with `node --version`)
- A GitHub account (free at github.com)
- 10–15 minutes

## 1. Local Test Run (verify before deploying)

```bash
cd project
node server.js
```

Then open http://localhost:3000 in your browser. You should see the home page.
Press `Ctrl + C` in the terminal to stop the server.

## 2. Create a GitHub Repository

1. Go to https://github.com/new
2. Repository name: `local-language-store` (or any name you like)
3. Choose **Public** (free tier requirement for Render free web service; private repos work on Vercel/Netlify free)
4. Do **not** add a README (we already have docs)
5. Click **Create repository**

## 3. Push Code to GitHub

Run these commands from the `project` folder (one at a time):

```bash
git init
```

```bash
printf 'store.db\nnode_modules/\n.DS_Store\n' > .gitignore
```

```bash
git add .
```

```bash
git commit -m "Zero-dependency local-language store and guide portal"
```

```bash
git branch -M main
```

```bash
git remote add origin https://github.com/YOUR-USERNAME/local-language-store.git
```

```bash
git push -u origin main
```

Replace `YOUR-USERNAME` with your actual GitHub username.

**Note:** `store.db` is in `.gitignore` because it contains your data. The host creates it fresh on first run.

## 4. Deploy on Render (Recommended — runs Node servers on free tier)

Render's free tier can run a full Node.js server, which this project needs (it uses `node:sqlite` server-side).

1. Go to https://render.com and sign in with your **GitHub account**
2. Click **New +** → **Web Service**
3. Connect your `local-language-store` repository
4. Fill in:
   - **Name:** `local-language-store`
   - **Environment:** `Node`
   - **Build Command:** `echo "no build needed"`
   - **Start Command:** `node server.js`
   - **Instance Type:** **Free**
5. Click **Create Web Service**

Render will deploy in 2–3 minutes. Your site will be live at:
`https://local-language-store.onrender.com`

### Important Free-Tier Notes (Render)
- Free services **spin down after 15 minutes of inactivity** — first visitor after idle waits ~30 seconds while it wakes up. This is normal.
- `node:sqlite` requires Node 22+. If Render's default is older, add a file named `.nvmrc` in the project root containing just:
  ```
  22
  ```
- SQLite data lives on Render's ephemeral disk — **export CSV backups regularly** (Admin → Dashboard → Export buttons). If the service is recreated, the database resets to defaults.

## 5. Alternative Hosts

### Vercel (works, but server-side SQLite needs care)
Vercel's serverless functions do **not** support persistent file-based SQLite. Use only if you convert storage to a hosted free DB later. Not recommended for this build.

### Netlify (same limitation)
Static hosting only — cannot run `node server.js` persistently. Not recommended for this build.

### Your Own Machine (always free)
```bash
node server.js
```
Site is at http://localhost:3000. To expose it to the internet, use a free tunnel like Cloudflare Tunnel or ngrok's free tier.

## 6. First-Run Setup After Deploy

1. Open `https://your-site.onrender.com/admin/login`
2. Log in with the default admin:
   - **Email:** `admin@mybusiness.in`
   - **Password:** `admin123`
3. **Change these immediately** (Admin → Settings):
   - Set your real UPI ID (this shows on the product page QR)
   - Set your support WhatsApp number and email
4. **Change the admin password** (see below)

### Change Admin Password
Edit the seed line in `server.js` (the `ADMIN_EMAIL` / `ADMIN_PASSWORD` constants), delete `store.db`, restart the server, then change `store.db` back in `.gitignore` flow. Simplest safe method:
1. In `server.js`, find `const ADMIN_PASSWORD = 'admin123'`
2. Change to your new password
3. Delete the `store.db` file (only if you're okay losing test data)
4. Restart the server — it re-seeds with the new password
5. Commit and push so the deployed site gets the change

## 7. Backups (CSV Export — Rule 3)

Manual backups only, per the zero-cost constraint:
1. Log in as admin → Dashboard
2. Click **Export Orders CSV** → save the file
3. Click **Export Products CSV** → save the file
4. Store these files somewhere safe (Google Drive free tier works)

Do this weekly, or after any big change. On Render free tier, **do this before any re-deploy** — the database can reset.

## 8. Custom Domain (Optional, Free)

1. In Render dashboard → your service → **Settings** → **Custom Domains**
2. Add your domain (e.g., `store.mydomain.in`)
3. Render shows DNS records to add at your domain registrar (GoDaddy, Namecheap, etc.)
4. SSL certificate is issued automatically and free (Let's Encrypt)

If you skip this, your free `*.onrender.com` URL works fine forever.

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| Site won't start on Render | Check Render logs tab; most common cause is Node version — add `.nvmrc` with `22` |
| `node:sqlite` error "module not found" | Your Node version is below 22 — install Node 22+, or add `.nvmrc` |
| Page loads but styles missing | Ensure `public/` folder was pushed to GitHub (`git status`) |
| Admin login says invalid | Delete `store.db`, restart server to re-seed defaults |
| Database reset after re-deploy | Expected on Render free tier — restore from your CSV backups, or re-enter via admin panel |
| Port already in use locally | Change `PORT` in `server.js` (e.g., 3001) and visit http://localhost:3001 |

## 10. Rollback

Every `git push` is a version. To undo a bad change:
```bash
git revert <commit-hash>
git push
```
Render re-deploys automatically from the previous working state.
