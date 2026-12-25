import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create SQLite database connection
const db = new DatabaseSync('./store.db');

// Create tables if they don't exist
db.exec(`

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'admin',
  created_at DATETIME DEFAULT (datetime('now')),
  last_login DATETIME
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  language TEXT DEFAULT 'hindi',
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS guides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  content TEXT,
  category_id INTEGER,
  price INTEGER DEFAULT 0,
  is_published BOOLEAN DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now')),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  content_url TEXT,
  price INTEGER NOT NULL,
  category_id INTEGER,
  language TEXT DEFAULT 'hindi',
  is_published BOOLEAN DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now')),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT UNIQUE NOT NULL,
  user_name TEXT,
  user_email_or_whatsapp TEXT,
  utr_12_digit TEXT,
  payment_screenshot_url TEXT,
  product_id INTEGER,
  guide_id INTEGER,
  status TEXT DEFAULT 'pending',
  admin_notes TEXT,
  created_at DATETIME DEFAULT (datetime('now')),
  approved_at DATETIME,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (guide_id) REFERENCES guides(id)
);

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  upi_id TEXT NOT NULL,
  upi_name TEXT NOT NULL,
  support_whatsapp TEXT,
  support_email TEXT,
  currency TEXT DEFAULT 'INR',
  guide_price_min INTEGER DEFAULT 0,
  guide_price_max INTEGER DEFAULT 99,
  product_price_min INTEGER DEFAULT 49,
  product_price_max INTEGER DEFAULT 299,
  created_at DATETIME DEFAULT (datetime('now'))
);
`);

// Seed data if tables are empty
const countUsers = db.prepare(`SELECT COUNT(*) as cnt FROM users`).get();
if (countUsers.cnt === 0) {
  // Insert default admin (password: admin123)
  const passwordHash = crypto.scryptSync('admin123', 'salt', 64).toString('base64');
  db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)`).run(
    'admin@mybusiness.in',
    passwordHash
  );
}

// Seed categories
db.prepare(`INSERT OR IGNORE INTO categories (name, language, slug, description, sort_order) VALUES (?, ?, ?, ?, ?)`).run('General Knowledge', 'hindi', 'general', 'General knowledge guides in Hindi', 1);
db.prepare(`INSERT OR IGNORE INTO categories (name, language, slug, description, sort_order) VALUES (?, ?, ?, ?, ?)`).run('Math Practice', 'hindi', 'math', 'Math practice worksheets', 2);

// Seed store settings
db.prepare(`
  INSERT OR IGNORE INTO store_settings (upi_id, upi_name, support_whatsapp, support_email, currency)
  VALUES ('mybusiness@upi', 'My Business UPI', '+91 98765 43210', 'support@mybusiness.in', 'INR')
`).run();

// Seed products (example paid templates)
db.prepare(`
  INSERT OR IGNORE INTO products (title, slug, description, content_url, price, category_id, language, is_published, sort_order)
  VALUES
    ('Math Practice Pack', 'math-pack', 'Complete math practice worksheets for Hindi students', '/assets/uploads/math-pack.pdf', 99, 2, 'hindi', 1, 0),
    ('Business Template Bundle', 'business-templates', 'Professional business templates in Hindi', '/assets/uploads/business-templates.pdf', 199, 2, 'hindi', 1, 1)
`).run();

// Seed guides (example free guides)
db.prepare(`
  INSERT OR IGNORE INTO guides (title, slug, content, category_id, price, is_published)
  VALUES
    ('Basic Hindi Alphabet', 'basic-hindi-alphabet', 'Learn the Hindi alphabet with practice exercises', 1, 0, 1),
    ('Math Basics', 'math-basics', 'Fundamental math concepts for Hindi students', 2, 0, 1)
`).run();

// Create indexes
db.exec(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_guides_slug ON guides(slug)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_order_code ON orders(order_code)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_product_id ON orders(product_id)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_guide_id ON orders(guide_id)`);

// Middleware to parse JSON bodies
const parseJson = (req) => {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
  });
};

// Session cookie middleware
const requireAdminAuth = (req, res, next) => {
  const cookie = req.headers.cookie?.split('; ').find(c => c.startsWith('admin_auth='))?.split('=')[1];
  if (!cookie) {
    res.statusCode = 302;
    res.setHeader('Location', '/admin/login');
    res.end();
    return;
  }

  try {
    const decoded = Buffer.from(cookie, 'base64').toString('utf8');
    const email = decoded.split(':')[0];

    // DB query: SELECT email FROM users WHERE email = ?
    const user = db.prepare('SELECT email FROM users WHERE email = ?').get(email);

    if (user) {
      next();
    } else {
      res.clearCookie('admin_auth');
      res.statusCode = 302;
      res.setHeader('Location', '/admin/login');
      res.end();
    }
  } catch (e) {
    res.clearCookie('admin_auth');
    res.statusCode = 302;
    res.setHeader('Location', '/admin/login');
    res.end();
  }
};

// HTTP server setup
const server = http.createServer(async (req, res) => {
  // Set security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'");

  // Parse URL
  const url = new URL(req.url, 'http://localhost');
  const method = req.method;
  const pathname = url.pathname;

  // Public routes (no admin auth required)
  if (pathname.startsWith('/') && !pathname.startsWith('/admin')) {
    await handlePublicRoute(req, res, pathname);
    return;
  }

  // Admin routes (require auth)
  if (pathname.startsWith('/admin')) {
    requireAdminAuth(req, res, async () => {
      await handleAdminRoute(req, res, pathname);
    });
    return;
  }

  // 404 for unknown routes
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <html>
      <head><title>404 Not Found</title></head>
      <body><h1>404 Not Found</h1><p>The requested URL was not found on this server.</p></body>
    </html>
  `);
});

// Public route handler
async function handlePublicRoute(req, res, pathname) {
  // Handle static files from /public
  if (pathname !== '/') {
    let filePath = '.' + pathname;
    if (pathname.endsWith('/')) {
      filePath += 'index.html';
    }

    const absolutePath = path.resolve(filePath);
    const isDirectory = await fs.promises.stat(absolutePath).then(stats => stats.isDirectory());

    if (isDirectory) {
      filePath += '/index.html';
      const absolutePath = path.resolve(filePath);
    }

    try {
      const stats = await fs.promises.stat(absolutePath);
      if (!stats.isFile()) {
        res.statusCode = 404;
        res.end('404 Not Found');
        return;
      }

      let ext = path.extname(absolutePath).toLowerCase();
      let contentType = 'text/html';

      if (ext === '.css') contentType = 'text/css';
      else if (ext === '.js') contentType = 'application/javascript';
      else if (ext === '.png') contentType = 'image/png';
      else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
      else if (ext === '.svg') contentType = 'image/svg+xml';
      else if (ext === '.json') contentType = 'application/json';

      res.setHeader('Content-Type', contentType);
      const data = await fs.promises.readFile(absolutePath);
      res.end(data);
    } catch (err) {
      if (err.code === 'ENOENT') {
        res.statusCode = 404;
        res.end('404 Not Found');
      } else {
        res.statusCode = 500;
        res.end('500 Internal Server Error');
      }
    }
    return;
  }

  // Home page
  if (pathname === '/') {
    await homePage(req, res);
    return;
  }

  // Guides list
  if (pathname === '/guides') {
    await guidesList(req, res);
    return;
  }

  // Guide reader
  if (pathname.startsWith('/guide/')) {
    const slug = pathname.substring(7);
    await guideReader(req, res, slug);
    return;
  }

  // Storefront
  if (pathname === '/store') {
    await storefront(req, res);
    return;
  }

  // Product detail
  if (pathname.startsWith('/product/')) {
    const slug = pathname.substring(9);
    await productDetail(req, res, slug);
    return;
  }

  // UPI submit form
  if (pathname === '/upi-submit') {
    await submitUPIProof(req, res);
    return;
  }

  // Order status
  if (pathname.startsWith('/order/')) {
    const orderCode = pathname.substring(7);
    await orderStatus(req, res, orderCode);
    return;
  }
}

// Admin route handler
async function handleAdminRoute(req, res, pathname) {
  // Admin login
  if (pathname === '/admin/login' && method === 'GET') {
    await adminLoginForm(req, res);
    return;
  }

  if (pathname === '/admin/login' && method === 'POST') {
    await adminLogin(req, res);
    return;
  }

  // Admin dashboard
  if (pathname === '/admin/dashboard') {
    await adminDashboard(req, res);
    return;
  }

  // Order verification
  if (pathname === '/admin/orders/verify' && method === 'GET') {
    await verifyOrdersForm(req, res);
    return;
  }

  if (pathname === '/admin/orders/verify' && method === 'POST') {
    await verifyOrders(req, res);
    return;
  }

  // Guide manager
  if (pathname === '/admin/guides' && method === 'GET') {
    await guideManagerList(req, res);
    return;
  }
  if (pathname === '/admin/guides' && method === 'POST') {
    await guideManagerCreate(req, res);
    return;
  }

  // Product manager
  if (pathname === '/admin/products' && method === 'GET') {
    await productManagerList(req, res);
    return;
  }
  if (pathname === '/admin/products' && method === 'POST') {
    await productManagerCreate(req, res);
    return;
  }

  // Settings
  if (pathname === '/admin/settings' && method === 'GET') {
    await settingsPage(req, res);
    return;
  }
  if (pathname === '/admin/settings' && method === 'POST') {
    await settingsUpdate(req, res);
    return;
  }

  // 404 for admin routes
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <html>
      <head><title>404 Not Found</title></head>
      <body><h1>404 Not Found</h1><p>The requested URL was not found on this server.</p></body>
    </html>
  `);
}

// Home page
async function homePage(req, res) {
  const guides = db.prepare(`
    SELECT g.title, g.slug, g.content, c.name as category_name, g.price
    FROM guides g
    JOIN categories c ON g.category_id = c.id
    WHERE g.is_published = 1
    ORDER BY c.sort_order, g.created_at DESC
    LIMIT 4
  `).all();

  const storeSettings = db.prepare(`SELECT * FROM store_settings WHERE id = 1`).get();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Local-Language Digital Product Store</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>स्वागत है!</h1>
          <p>भारत के लिए मुफ्त गाइड और डिजिटल उत्पादों की दुकान</p>
          <a href="/store" class="btn-primary">दुकान देखें</a>
        </header>

        <div class="featured-guides">
          <h2>सुझाए गए गाइड्स</h2>
          <div class="grid">
            <div class="card">
              <h3><a href="/guide/basic-hindi-alphabet">बेसिक हिंदी अल्फाबेट</a></h3>
              <p>हिंदी में नमस्ते सीखें</p>
              <span class="category-chip">जनरल</span>
            </div>
            <div class="card">
              <h3><a href="/guide/math-basics">गणित बेसिक्स</a></h3>
              <p>गणित की मूल अवधारणाएं</p>
              <span class="category-chip">गणित</span>
            </div>
          </div>
        </div>

        <div class="cta">
          <h2>हमारे उत्पाद</h2>
          <p>₹49 - ₹299 के डिजिटल टेम्पलेट्स</p>
          <a href="/store" class="btn-primary">दुकान देखें</a>
        </div>
      </div>
    </body>
    </html>
  `);
}

// Guides list
async function guidesList(req, res) {
  const categoryFilter = req.url.includes('category=') ? req.url.split('category=')[1].split('&')[0] : '';
  const languageFilter = req.url.includes('language=') ? req.url.split('language=')[1].split('&')[0] : '';

  let query = `
    SELECT g.title, g.slug, g.content, c.name as category_name, g.price
    FROM guides g
    JOIN categories c ON g.category_id = c.id
    WHERE g.is_published = 1
  `;

  const params = [];

  if (categoryFilter) {
    query += ' AND c.slug = ?';
    params.push(categoryFilter);
  }

  if (languageFilter) {
    query += ' AND g.language = ?';
    params.push(languageFilter);
  }

  query += ' ORDER BY c.sort_order, g.created_at DESC';

  const guides = db.prepare(query).all(params);

  const categories = db.prepare(`
    SELECT id, name, slug, language, description
    FROM categories
    ORDER BY sort_order
  `).all();

  const searchQuery = req.url.includes('search=') ? req.url.split('search=')[1].split('&')[0] : '';

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>गाइड्स लाइब्रेरी</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>गाइड्स लाइब्रेरी</h1>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <div class="filters">
          <form method="GET" action="/guides">
            <input type="text" name="search" placeholder="खोजें..." value="${searchQuery}">
            <select name="category">
              <option value="">सभी श्रेणियाँ</option>
              ${categories.map(cat => `<option value="${cat.slug}" ${cat.slug === categoryFilter ? 'selected' : ''}>${cat.name}</option>`).join('')}
            </select>
            <select name="language">
              <option value="">सभी भाषाएं</option>
              <option value="hindi" ${languageFilter === 'hindi' ? 'selected' : ''}>हिंदी</option>
              <option value="english" ${languageFilter === 'english' ? 'selected' : ''}>अंग्रेज़ी</option>
            </select>
            <button type="submit" class="btn-primary">फिल्टर करें</button>
          </form>
        </div>

        <div class="grid">
          ${guides.map(guide => `
            <div class="card">
              <h3><a href="/guide/${guide.slug}">${guide.title}</a></h3>
              <p>${guide.content.substring(0, 100)}...</p>
              <span class="category-chip">${guide.category_name}</span>
              <span class="price-chip">${guide.price > 0 ? '₹' + guide.price : 'मुफ्त'}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </body>
    </html>
  `);
}

// Guide reader
async function guideReader(req, res, slug) {
  const guide = db.prepare(`
    SELECT g.title, g.content, c.name as category_name
    FROM guides g
    JOIN categories c ON g.category_id = c.id
    WHERE g.slug = ? AND g.is_published = 1
  `).get(slug);

  if (!guide) {
    res.statusCode = 404;
    res.end('404 Not Found');
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${guide.title}</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>${guide.title}</h1>
          <p class="category-tag">${guide.category_name}</p>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <article>
          <div class="content">${guide.content.replace(/\n/g, '<br>').replace(/</g, '<').replace(/>/g, '>')}</div>
        </article>

        <div class="actions">
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
          <a href="whatsapp://send?text=Check%20out%3A%20${encodeURIComponent(guide.title)}%0A${encodeURIComponent('/guide/' + slug)}" class="btn-secondary" target="_blank">शेयर करें</a>
          <button onclick="window.print()" class="btn-secondary">प्रिंट करें</button>
        </div>
      </div>
    </body>
    </html>
  `);
}

// Storefront
async function storefront(req, res) {
  const categoryFilter = req.url.includes('category=') ? req.url.split('category=')[1].split('&')[0] : '';
  const priceFilter = req.url.includes('price=') ? req.url.split('price=')[1].split('&')[0] : '';

  let query = `
    SELECT p.title, p.slug, p.description, p.price, c.name as category_name
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.is_published = 1
  `;

  const params = [];

  if (categoryFilter) {
    query += ' AND c.slug = ?';
    params.push(categoryFilter);
  }

  if (priceFilter) {
    query += ' AND p.price BETWEEN ? AND ?';
    params.push(parseInt(priceFilter), parseInt(priceFilter));
  }

  query += ' ORDER BY c.sort_order, p.price';

  const products = db.prepare(query).all(params);

  const categories = db.prepare(`
    SELECT id, name, slug, language, description
    FROM categories
    ORDER BY sort_order
  `).all();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>हमारी दुकान</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>हमारी दुकान</h1>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <div class="filters">
          <form method="GET" action="/store">
            <input type="text" name="search" placeholder="खोजें...">
            <select name="category">
              <option value="">सभी श्रेणियाँ</option>
              ${categories.map(cat => `<option value="${cat.slug}" ${cat.slug === categoryFilter ? 'selected' : ''}>${cat.name}</option>`).join('')}
            </select>
            <input type="number" name="price" placeholder="मूल्य (₹)" min="0">
            <button type="submit" class="btn-primary">फिल्टर करें</button>
          </form>
        </div>

        <div class="grid">
          ${products.map(product => `
            <div class="card">
              <div class="image">
                <a href="/product/${product.slug}">
                  <img src="/assets/placeholder.jpg" alt="${product.title}">
                </a>
              </div>
              <h3><a href="/product/${product.slug}">${product.title}</a></h3>
              <p>${product.description.substring(0, 100)}...</p>
              <span class="price-chip">${product.price > 0 ? '₹' + product.price : 'मुफ्त'}</span>
              <a href="/product/${product.slug}" class="btn-primary">खरीदें</a>
            </div>
          `).join('')}
        </div>
      </div>
    </body>
    </html>
  `);
}

// Product detail
async function productDetail(req, res, slug) {
  const product = db.prepare(`
    SELECT p.title, p.description, p.price, p.content_url, c.name as category_name, c.language
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.slug = ? AND p.is_published = 1
  `).get(slug);

  if (!product) {
    res.statusCode = 404;
    res.end('404 Not Found');
    return;
  }

  const storeSettings = db.prepare(`SELECT * FROM store_settings WHERE id = 1`).get();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${product.title}</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>${product.title}</h1>
          <p class="category-tag">${product.category_name} (${product.language})</p>
          <p class="price">₹${product.price}</p>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <div class="product-details">
          <div class="image">
            <img src="${product.content_url}" alt="${product.title}">
          </div>
          <div class="details">
            <p>${product.description}</p>
            <h3>भुगतान जानकारी</h3>
            <div class="upi-section">
              <h4>UPI से भुगतान करें</h4>
              <p><strong>UPI ID:</strong> ${storeSettings.upi_id}</p>
              <p><strong>UPI नाम:</strong> ${storeSettings.upi_name}</p>
              <img src="/assets/qr-placeholder.png" alt="UPI QR Code" class="qr-code">
              <button onclick="window.location.href='whatsapp://send?text=Check%20out%20${encodeURIComponent(product.title)}%20₹${product.price}%0A${encodeURIComponent(storeSettings.upi_id)}'" class="btn-primary">UPI से भुगतान करें</button>
            </div>
          </div>
        </div>
      </div>
    </body>
    </html>
  `);
}

// UPI submit form
async function submitUPIProof(req, res) {
  if (method !== 'POST') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }

  const formData = await parseJson(req);

  // Validate form data
  if (!formData.name || !formData.contact || !formData.utr || !formData.screenshot) {
    res.statusCode = 400;
    res.end('कृपया सभी फ़ील्ड भरें');
    return;
  }

  if (formData.utr.length !== 12) {
    res.statusCode = 400;
    res.end('UTR नंबर 12 अंक का होना चाहिए');
    return;
  }

  // Check if screenshot is an image
  const ext = formData.screenshot.name?.split('.').pop().toLowerCase();
  if (!['jpg', 'jpeg', 'png'].includes(ext)) {
    res.statusCode = 400;
    res.end('केवल छवि फ़ाइलें अपलोड की जा सकती हैं');
    return;
  }

  // Save screenshot to /public/assets/uploads/
  const uploadDir = path.join(__dirname, 'public', 'assets', 'uploads');
  if (!(await fs.promises.access(uploadDir)).then(() => true).catch(() => {
    throw new Error('Upload directory does not exist');
  }));

  const filename = `${crypto.randomUUID()}-${formData.screenshot.name}`;
  const filePath = path.join(uploadDir, filename);

  await fs.promises.copyFile(formData.screenshot.path, filePath);

  // Create order
  const orderCode = 'ORD' + crypto.randomUUID().substring(0, 6).toUpperCase();
  const storeSettings = db.prepare(`SELECT * FROM store_settings WHERE id = 1`).get();

  db.prepare(`
    INSERT INTO orders (order_code, user_name, user_email_or_whatsapp, utr_12_digit, payment_screenshot_url, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run([
    orderCode,
    formData.name,
    formData.contact,
    formData.utr,
    `/assets/uploads/${filename}`
  ]);

  res.statusCode = 200;
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>सबमिट सफल</title>
    </head>
    <body>
      <h1>सबमिट सफल!</h1>
      <p>आपका भुगतान सबमिट हो गया है। एक बार admins द्वारा मंजूरी मिलने के बाद आप अपने डाउनलोड लिंक प्राप्त करेंगे।</p>
      <a href="/" class="btn-secondary">ब्राउज़ करें</a>
    </body>
    </html>
  `);
}

// Order status
async function orderStatus(req, res, orderCode) {
  const order = db.prepare(`
    SELECT * FROM orders WHERE order_code = ?
    ORDER BY created_at DESC
  `).get(orderCode);

  if (!order) {
    res.statusCode = 404;
    res.end('404 Not Found');
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>ऑर्डर स्टेटस</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>ऑर्डर ${orderCode}</h1>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <div class="order-info">
          <p><strong>स्टेटस:</strong> <span class="status-badge ${order.status}">${order.status}</span></p>
          <p><strong>तारीख:</strong> ${order.created_at}</p>
          ${order.approved_at ? `<p><strong>मंजूरी गई:</strong> ${order.approved_at}</p>` : ''}
        </div>

        ${order.status === 'approved' ? `
          <div class="download-links">
            <h3>डाउनलोड लिंक</h3>
            <a href="${order.payment_screenshot_url}" class="btn-primary" target="_blank">पेमेंट स्क्रीनशॉट डाउनलोड करें</a>
            <a href="/assets/uploads/${order.payment_screenshot_url.split('/').pop()}" class="btn-primary" target="_blank">गाइड/प्रोडक्ट डाउनलोड करें</a>
          </div>
        ` : ''}

        ${order.status === 'pending' ? `
          <div class="pending-message">
            <p>प्रशासन द्वारा मंजूरी के बाद डाउनलोड लिंक उपलब्ध होंगे।</p>
          </div>
        ` : ''}

        ${order.status === 'rejected' ? `
          <div class="rejected-message">
            <p>ऑर्डर अस्वीकार कर दिया गया है। कृपया पुनः सबमिट कर सकते हैं。</p>
          </div>
        ` : ''}
      </div>
    </body>
    </html>
  `);
}

// Admin login form
async function adminLoginForm(req, res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Admin Login</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>Admin Login</h1>
        </header>

        <form method="POST" action="/admin/login">
          <div class="form-group">
            <label for="email">Email:</label>
            <input type="email" id="email" name="email" required>
          </div>
          <div class="form-group">
            <label for="password">Password:</label>
            <input type="password" id="password" name="password" required>
          </div>
          <button type="submit" class="btn-primary">Login</button>
        </form>
      </div>
    </body>
    </html>
  `);
}

// Admin login
async function adminLogin(req, res) {
  const formData = await parseJson(req);

  // Validate input
  if (!formData.email || !formData.password) {
    res.statusCode = 400;
    res.end('कृपया सभी फ़ील्ड भरें');
    return;
  }

  // Get admin user
  const admin = db.prepare(`SELECT * FROM users WHERE email = ?`).get(formData.email);

  if (!admin) {
    res.statusCode = 401;
    res.end('गलत ईमेल या पासवर्ड');
    return;
  }

  // Verify password hash
  const passwordHash = crypto.scryptSync(formData.password, 'salt', 64).toString('base64');
  if (admin.password_hash !== passwordHash) {
    res.statusCode = 401;
    res.end('गलत ईमेल या पासवर्ड');
    return;
  }

  // Set admin auth cookie
  const timestamp = Date.now();
  const cookieValue = Buffer.from(`${admin.email}:${timestamp}`).toString('base64');
  res.setHeader('Set-Cookie', `admin_auth=${cookieValue}; HttpOnly; path=/; same-site=strict`);

  res.statusCode = 302;
  res.setHeader('Location', '/admin/dashboard');
  res.end();
}

// Admin dashboard
async function adminDashboard(req, res) {
  const totalGuides = db.prepare(`SELECT COUNT(*) as cnt FROM guides WHERE is_published = 1`).get();
  const totalProducts = db.prepare(`SELECT COUNT(*) as cnt FROM products WHERE is_published = 1`).get();
  const pendingOrders = db.prepare(`SELECT COUNT(*) as cnt FROM orders WHERE status = 'pending'`).get();
  const approvedRevenue = db.prepare(`SELECT SUM(price) as total FROM products WHERE is_published = 1`).get();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Admin Dashboard</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>Admin Dashboard</h1>
          <a href="/admin/login" class="btn-secondary">Logout</a>
        </header>

        <div class="dashboard-grid">
          <div class="card">
            <h2>कुल गाइड्स</h2>
            <p>${totalGuides.cnt}</p>
          </div>
          <div class="card">
            <h2>कुल प्रोडक्ट्स</h2>
            <p>${totalProducts.cnt}</p>
          </div>
          <div class="card">
            <h2>लंबित ऑर्डर</h2>
            <p>${pendingOrders.cnt}</p>
          </div>
          <div class="card">
            <h2>कुल आय</h2>
            <p>₹${approvedRevenue.total || 0}</p>
          </div>
        </div>

        <div class="quick-links">
          <a href="/admin/orders/verify" class="btn-primary">ऑर्डर वेरिफ़ाई करें</a>
          <a href="/admin/guides" class="btn-primary">गाइड्स मैनेज करें</a>
          <a href="/admin/products" class="btn-primary">प्रोडक्ट्स मैनेज करें</a>
          <a href="/admin/settings" class="btn-primary">सेटिंग्स</a>
        </div>
      </div>
    </body>
    </html>
  `);
}

// Order verification form
async function verifyOrdersForm(req, res) {
  const orders = db.prepare(`
    SELECT * FROM orders WHERE status = 'pending' ORDER BY created_at DESC
  `).all();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>ऑर्डर वेरिफ़ाई</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>ऑर्डर वेरिफ़ाई</h1>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <form method="POST" action="/admin/orders/verify">
          <div class="orders-list">
            ${orders.map(order => `
              <div class="order-card">
                <h3>ऑर्डर ${order.order_code}</h3>
                <p>ग्राहक: ${order.user_name}</p>
                <p>संपर्क: ${order.user_email_or_whatsapp}</p>
                <p>UTR: ${order.utr_12_digit}</p>
                <img src="${order.payment_screenshot_url}" alt="Payment Screenshot" class="screenshot-thumbnail">
                <div class="actions">
                  <button type="submit" name="action" value="approve" class="btn-primary">मंजूरी दें</button>
                  <button type="submit" name="action" value="reject" class="btn-secondary">अस्वीकार करें</button>
                </div>
              </div>
            `).join('')}
          </div>

          <input type="hidden" name="order_code" value="">
        </form>
      </div>
    </body>
    </html>
  `);
}

// Order verification
async function verifyOrders(req, res) {
  const formData = await parseJson(req);
  const orderCode = formData.order_code;
  const action = formData.action;

  if (!orderCode || !['approve', 'reject'].includes(action)) {
    res.statusCode = 400;
    res.end('गलत अनुरोध');
    return;
  }

  const order = db.prepare(`SELECT * FROM orders WHERE order_code = ?`).get(orderCode);
  if (!order) {
    res.statusCode = 404;
    res.end('ऑर्डर नहीं मिला');
    return;
  }

  if (action === 'approve') {
    db.prepare(`UPDATE orders SET status = 'approved', approved_at = datetime('now') WHERE order_code = ?`).run(orderCode);
  } else if (action === 'reject') {
    db.prepare(`UPDATE orders SET status = 'rejected' WHERE order_code = ?`).run(orderCode);
  }

  res.statusCode = 302;
  res.setHeader('Location', '/admin/orders/verify');
  res.end();
}

// Guide manager list
async function guideManagerList(req, res) {
  const guides = db.prepare(`
    SELECT g.id, g.title, g.slug, g.content, c.name as category_name, g.price, g.is_published
    FROM guides g
    JOIN categories c ON g.category_id = c.id
    ORDER BY g.created_at DESC
  `).all();

  const categories = db.prepare(`
    SELECT id, name, slug, language, description
    FROM categories
    ORDER BY sort_order
  `).all();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>गाइड्स मैनेजर</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>गाइड्स मैनेजर</h1>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <div class="grid">
          ${guides.map(guide => `
            <div class="card">
              <h3>${guide.title}</h3>
              <p>${guide.category_name} | ₹${guide.price}</p>
              <span class="status-chip ${guide.is_published ? 'published' : 'draft'}">${guide.is_published ? 'पब्लिश्ड' : 'ड्राफ्ट'}</span>
              <button class="btn-secondary" onclick="window.location.href='/admin/guides/${guide.id}'">एडिट</button>
              <button class="btn-secondary" onclick="if(confirm('क्या आप इस गाइड को हटाना चाहते हैं?')) { window.location.href='/admin/guides/delete/${guide.id}' }">हटाएँ</button>
            </div>
          `).join('')}
        </div>

        <a href="/admin/guides/new" class="btn-primary">नया गाइड बनाएँ</a>
      </div>
    </body>
    </html>
  `);
}

// Guide manager create
async function guideManagerCreate(req, res) {
  const formData = await parseJson(req);

  // Validate form data
  if (!formData.title || !formData.slug || !formData.content || !formData.category_id) {
    res.statusCode = 400;
    res.end('कृपया सभी आवश्यक फ़ील्ड भरें');
    return;
  }

  // Insert guide
  db.prepare(`
    INSERT INTO guides (title, slug, content, category_id, price, is_published)
    VALUES (?, ?, ?, ?, ?, 1)
  `).run([
    formData.title,
    formData.slug,
    formData.content,
    formData.category_id,
    formData.price || 0
  ]);

  res.statusCode = 302;
  res.setHeader('Location', '/admin/guides');
  res.end();
}

// Product manager list
async function productManagerList(req, res) {
  const products = db.prepare(`
    SELECT p.id, p.title, p.slug, p.description, p.price, c.name as category_name, p.language, p.is_published
    FROM products p
    JOIN categories c ON p.category_id = c.id
    ORDER BY p.created_at DESC
  `).all();

  const categories = db.prepare(`
    SELECT id, name, slug, language, description
    FROM categories
    ORDER BY sort_order
  `).all();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>प्रोडक्ट्स मैनेजर</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>प्रोडक्ट्स मैनेजर</h1>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <div class="grid">
          ${products.map(product => `
            <div class="card">
              <h3>${product.title}</h3>
              <p>${product.category_name} (${product.language}) | ₹${product.price}</p>
              <span class="status-chip ${product.is_published ? 'published' : 'draft'}">${product.is_published ? 'पब्लिश्ड' : 'ड्राफ्ट'}</span>
              <button class="btn-secondary" onclick="window.location.href='/admin/products/${product.id}'">एडिट</button>
              <button class="btn-secondary" onclick="if(confirm('क्या आप इस प्रोडक्ट को हटाना चाहते हैं?')) { window.location.href='/admin/products/delete/${product.id}' }">हटाएँ</button>
            </div>
          `).join('')}
        </div>

        <a href="/admin/products/new" class="btn-primary">नया प्रोडक्ट बनाएँ</a>
      </div>
    </body>
    </html>
  `);
}

// Product manager create
async function productManagerCreate(req, res) {
  const formData = await parseJson(req);

  // Validate form data
  if (!formData.title || !formData.slug || !formData.description || !formData.price || !formData.category_id) {
    res.statusCode = 400;
    res.end('कृपया सभी आवश्यक फ़ील्ड भरें');
    return;
  }

  // Insert product
  db.prepare(`
    INSERT INTO products (title, slug, description, price, category_id, language, is_published, sort_order)
    VALUES (?, ?, ?, ?, ?, 'hindi', 1, 0)
  `).run([
    formData.title,
    formData.slug,
    formData.description,
    formData.price,
    formData.category_id
  ]);

  res.statusCode = 302;
  res.setHeader('Location', '/admin/products');
  res.end();
}

// Settings page
async function settingsPage(req, res) {
  const storeSettings = db.prepare(`SELECT * FROM store_settings WHERE id = 1`).get();

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html');
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>सेटिंग्स</title>
      <link rel="stylesheet" href="/assets/css/style.css">
    </head>
    <body>
      <div class="container">
        <header>
          <h1>सेटिंग्स</h1>
          <a href="/" class="btn-secondary">ब्राउज़ करें</a>
        </header>

        <form method="POST" action="/admin/settings">
          <div class="form-group">
            <label for="upi_id">UPI ID:</label>
            <input type="text" id="upi_id" name="upi_id" value="${storeSettings.upi_id}" required>
          </div>
          <div class="form-group">
            <label for="upi_name">UPI नाम:</label>
            <input type="text" id="upi_name" name="upi_name" value="${storeSettings.upi_name}" required>
          </div>
          <div class="form-group">
            <label for="support_whatsapp">सहायता WhatsApp:</label>
            <input type="text" id="support_whatsapp" name="support_whatsapp" value="${storeSettings.support_whatsapp || ''}">
          </div>
          <div class="form-group">
            <label for="support_email">सहायता ईमेल:</label>
            <input type="text" id="support_email" name="support_email" value="${storeSettings.support_email || ''}">
          </div>
          <div class="form-group">
            <label for="currency">मुद्रा:</label>
            <input type="text" id="currency" name="currency" value="${storeSettings.currency || 'INR'}" readonly>
          </div>
          <div class="form-group">
            <label for="guide_price_min">गाइड्स की न्यूनतम कीमत:</label>
            <input type="number" id="guide_price_min" name="guide_price_min" value="${storeSettings.guide_price_min || 0}" min="0">
          </div>
          <div class="form-group">
            <label for="guide_price_max">गाइड्स की अधिकतम कीमत:</label>
            <input type="number" id="guide_price_max" name="guide_price_max" value="${storeSettings.guide_price_max || 99}" min="0">
          </div>
          <div class="form-group">
            <label for="product_price_min">प्रोडक्ट्स की न्यूनतम कीमत:</label>
            <input type="number" id="product_price_min" name="product_price_min" value="${storeSettings.product_price_min || 49}" min="0">
          </div>
          <div class="form-group">
            <label for="product_price_max">प्रोडक्ट्स की अधिकतम कीमत:</label>
            <input type="number" id="product_price_max" name="product_price_max" value="${storeSettings.product_price_max || 299}" min="0">
          </div>
          <button type="submit" class="btn-primary">सेटिंग्स अपडेट करें</button>
        </form>
      </div>
    </body>
    </html>
  `);
}

// Settings update
async function settingsUpdate(req, res) {
  const formData = await parseJson(req);

  // Validate form data
  if (!formData.upi_id || !formData.upi_name) {
    res.statusCode = 400;
    res.end('कृपया UPI ID और नाम दोनों भरें');
    return;
  }

  // Update store settings
  db.prepare(`
    UPDATE store_settings
    SET upi_id = ?, upi_name = ?, support_whatsapp = ?, support_email = ?,
        guide_price_min = ?, guide_price_max = ?, product_price_min = ?, product_price_max = ?
    WHERE id = 1
  `).run([
    formData.upi_id,
    formData.upi_name,
    formData.support_whatsapp || '',
    formData.support_email || '',
    formData.guide_price_min || 0,
    formData.guide_price_max || 99,
    formData.product_price_min || 49,
    formData.product_price_max || 299
  ]);

  res.statusCode = 302;
  res.setHeader('Location', '/admin/settings');
  res.end();
}

// Start the server
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});