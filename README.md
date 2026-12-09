# SubRadar — iOS-Ready Subscription Tracker PWA + Gmail Scanner

A lightweight, offline-first Progressive Web App for tracking recurring subscriptions, upcoming renewal dates, monthly budgets, and cost-per-use value—with built-in **client-side Gmail scanning** for Apple App Store, Google Play Store, and direct billing receipts.

## Features
- **Gmail Subscription Scanner**: Sign in with Google (`gmail.readonly`) directly from Safari on your iPhone—no backend server ever sees your emails. Dedicated parsers detect:
  - **Apple App Store & Apple Services** (`email.apple.com`, multi-item receipts, iCloud+, Apple One, free trials, cancellations)
  - **Google Play Store** (`googleplay-noreply@google.com`, `GPA.` order receipts, YouTube Premium, Google One, auto-renewing apps)
  - **Direct & Billing Providers** (Stripe, PayPal automatic payments, OpenAI/ChatGPT, Spotify, Netflix, etc.)
  - Automatically deduplicates repeated monthly receipts, infers billing cadence from intervals, and flags canceled subscriptions.
- **Radar Overview**: Monthly & annual burn rate, budget progress bar, category breakdown, 7-day upcoming renewals strip, instant search, and category filtering.
- **Renewal Calendar**: Monthly grid with renewal dots, tap-a-day details, and full monthly bill breakdown across weekly, monthly, quarterly, and yearly cycles.
- **Value Audit ("Worth It?")**: Log `+1 Use` to compute cost-per-use, flag rarely used services or ending free trials, and track annual savings from paused/cancelled subscriptions.
- **Native iPhone Calendar Reminders**: Export an `.ics` file with 2-day renewal alerts that imports straight into Apple Calendar.

## 1. Host It for Free (From Windows)

Because iOS Safari installs PWAs and Google OAuth requires HTTPS, host the `subradar` folder on any free static host:

### Option A: Netlify Drop (Fastest — 30 seconds)
1. Go to [app.netlify.com/drop](https://app.netlify.com/drop) in your Windows browser.
2. Drag and drop the entire `subradar` folder onto the page.
3. Copy your `https://....netlify.app` URL.

### Option B: GitHub Pages
1. Push the `subradar` folder to a GitHub repository.
2. In the repo go to **Settings → Pages → Deploy from a branch**.
3. Copy your `https://<your-username>.github.io/<repo-name>/` URL.

## 2. Enable Gmail Sign-In (Free 3-Minute Personal Setup)

Because SubRadar runs 100% privately in your own browser without a third-party server, create your own free Google Cloud OAuth Client ID once:

1. Open [console.cloud.google.com](https://console.cloud.google.com/) and create a new project (e.g., `SubRadar Personal`).
2. Go to **APIs & Services → Library**, search for **Gmail API**, and click **Enable**.
3. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External** (for personal `@gmail.com` accounts).
   - Fill in App Name (`SubRadar`) and your email.
   - Under **Scopes**, add `https://www.googleapis.com/auth/gmail.readonly`.
   - Under **Test users**, add your own Gmail address (keeping the app in Testing mode is free and skips Google's public app verification!).
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application**.
5. Under **Authorized JavaScript origins**, add your hosted URL (e.g., `https://your-site.netlify.app` or `http://localhost:8080` for local testing).
6. Copy the **Client ID** (`...apps.googleusercontent.com`), open SubRadar's **Scan** tab, paste it in, and tap **Sign in with Google & Scan Inbox**.

## 3. Install on iPhone Safari
1. Open your hosted SubRadar URL in **Safari** on your iPhone.
2. Tap the **Share** button (square with up arrow) → **Add to Home Screen** → **Add**.
