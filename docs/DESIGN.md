# Design Document (DESIGN.md)

## 1. Color Scheme (CSS Variables)

We use a light/dark color scheme with CSS variables for easy theming. All colors are defined in `/public/css/style.css` (or embedded in HTML).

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
  --success-bg: #e8f5e9;
  --warning-bg: #fff8e1;
  --error-bg: #ffebee;
}

[data-theme='dark'] {
  --bg-light: #1a1a2e;
  --text-light: #e0e0e0;
}
```

## 2. Typography (Devanagari/Hindi Support)

We use a system font stack with Noto Sans Devanagari as the primary font for Hindi/Devanagari text support.

```css
body {
  font-family: 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif;
  background-color: var(--bg-light);
  color: var(--text-light);
  margin: 0;
  padding: 0;
}

@font-face {
  font-family: 'Noto Sans Devanagari';
  src: url('/assets/fonts/NotoSansDevanagari-Variable.ttf') format('truetype');
  font-display: swap;
}
```

- **Hindi/Devanagari:** Noto Sans Devanagari (fallback to system fonts)
- **Latin characters:** system-ui or sans-serif
- **Font size:** 16px base, responsive with rem units
- **Line height:** 1.5 for readability
- **All text:** UTF-8 encoded, verified in SQLite round-trip

## 3. UI/UX Specifications

### 3.1 Mobile-First Design (320px minimum width)

All screens are designed to work at 375px width (iPhone SE) and scale up responsively.

### 3.2 The 13 UI Screens

| Screen | Description | Key Elements |
|---|---|---|
| **1. Home** | Landing page with featured content | Hero banner, 4 featured guide cards, store CTA button, category chips |
| **2. Guides Library** | List of all free guides | Filter dropdowns (category, language), search box, grid of guide cards |
| **3. Guide Reader** | Full content of a single guide | Title, full content with Hindi support, print button, WhatsApp share |
| **4. Storefront** | Browse paid products | Grid of product cards, price filter, category filter |
| **5. Product Detail** | Product information + UPI checkout | Title, description, price (₹49-₹299), UPI QR code, UPI ID, "Pay via UPI" button |
| **6. UPI Payment Submission** | Form for payment proof | Name, contact (email/WhatsApp), UTR 12-digit field, screenshot upload |
| **7. Order Status/Download** | Check order status, download vault | Order code, status badge, download buttons (if approved) |
| **8. Admin Login** | Admin authentication | Email/password form, error messages |
| **9. Admin Dashboard** | Overview with KPI cards | Total guides, products, pending orders, revenue |
| **10. Order Verification** | Admin approve/reject pending orders | List with UTR + screenshot side-by-side, approve/reject buttons |
| **10. Guide Manager** | CMS for guides | Create/edit/delete guides, content editor, category/language tags |
| **12. Product Manager** | CMS for products | Create/edit/delete products, price range validation |
| **13. Settings** | Store configuration | UPI ID, support contacts, price ranges, currency |

### 3.3 WhatsApp Share Integration

- **Location:** Every guide card and product card
- **Implementation:** Client-side JavaScript
- **Function:** `window.location = 'whatsapp://send?text=' + encodeURIComponent(text)`
- **Fallback:** Copy link to clipboard if WhatsApp not installed
- **Text format:** `Check out: [title]\n[preview]\n[link]`

### 3.4 Color Palette Usage

| Use Case | Color Variable |
|---|---|
| Primary buttons | `--primary` |
| Success messages | `--success` |
| Warning messages | `--warning` |
| Error messages | `--error` |
| Backgrounds | `--bg-light` / `--bg-dark` |
| Card backgrounds | `#f8f9fa` (light) or `#212121` (dark) |

### 3.5 Typography Scale

- **Headings:** 24px to 36px (h1-h3)
- **Body text:** 16px
- **Captions:** 14px
- **UI labels:** 12px

## 3. Screen-Specific Design Details

### 3.1 Home Page
- **Hero section:** Full-width background image (optional), title "Local Language Store & Guide Portal", tagline in Hindi
- **Featured guides:** 4 cards in a row on desktop, 2 in a row on mobile
- **CTA button:** "Explore Store" in primary color

### 3.2 Guides Library
- **Filters:** Dropdown for category, dropdown for language, text input for search
- **Grid layout:** 2 columns on mobile, 3 on tablet, 4 on desktop
- **Guide card:** Image (if available) or placeholder, title in Devanagari, short preview text

### 3.3 Guide Reader
- **Layout:** Single column, max-width 800px
- **Typography:** Large title (28px), body text 18px
- **Controls:** Print button (top right), WhatsApp share (top left)

### 3.4 Product Detail
- **Image/QR layout:** Left side (image of product or QR code), right side (details)
- **Price:** Large font (24px), INR symbol (₹) prefix
- **UPI QR:** Display as SVG or PNG, clickable to open in new tab

### 3.5 Order Status
- **Status badges:** Color-coded (pending: gray, approved: green, rejected: red)
- **Download buttons:** Hidden until status=approved, show "Download Template" or "Download Guide"

### 3.6 Admin Panel
- **Dashboard:** 4 KPI cards in a row on desktop, stacked on mobile
- **Order verification:** Table with columns: Order Code, Customer, UTR, Screenshot, Status, Actions
- **Action buttons:** "Approve" (green), "Reject" (red)

### 3.7 WhatsApp Share (Client-Side Implementation)
```javascript
function shareToWhatsApp(title, link) {
  const text = `Check out: ${title}\n${link}`;
  window.location.href = `whatsapp://send?text=${encodeURIComponent(text)}`;
}

// Fallback
function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    alert('Link copied to clipboard!');
  });
}
```

## 4. Accessibility Considerations

- **Color contrast:** All text/background combinations meet WCAG AA contrast ratios
- **Touch targets:** Buttons ≥ 44px, adequate spacing between elements
- **Screen reader:** All images have descriptive alt text (e.g., "UPI QR code for product")
- **Hindi support:** All text uses UTF-8, fonts support Devanagari characters
- **Reduced motion:** Respect `prefers-reduced-motion` media query for animations

## 5. Responsive Design Breakpoints

| Breakpoint | Description |
|---|---|
| 320px | Mobile (iPhone SE) - all content stacked vertically |
| 768px | Tablet - 2-column layout for grids |
| 1024px | Desktop - 3-4 column layouts |
| 1440px+ | Large desktop - full-width sections |

## 6. Branding

- **Logo:** Simple text logo "Local Store" in primary color
- **Color theme:** Primary blue (#1e88e5) with green accents for success
- **Tone:** Friendly, helpful, community-focused
- **Language:** Hindi/Devanagari for all user-facing text (with English fallbacks where needed)

## 7. UI Components

- **Card:** Rounded corners (4px), subtle shadow, padding 16px
- **Button:** Rounded (4px), primary color for primary actions, secondary color for secondary actions
- **Form:** Full-width labels, input fields with 1px border, error states with red border
- **Navigation:** Hamburger menu on mobile, horizontal on desktop

## 8. Design References

- **Font:** Noto Sans Devanagari (Google Fonts, but we'll self-host for offline use)
- **Color palette:** Inspired by Material Design but simplified for mobile performance
- **Layout:** CSS Grid for most layouts, Flexbox for alignment
- **Icons:** Simple SVGs or Unicode characters where possible

## 9. Design Constraints

- **Zero-dependency:** No external CSS frameworks (Tailwind, Bootstrap) - use custom CSS
- **Mobile-first:** Design for 320px first, scale up
- **Hindi support:** All text fields must support Devanagari characters without encoding issues
- **Performance:** Minimal CSS, no heavy JavaScript frameworks