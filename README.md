# EABYM — Smart EA Config & Start/Stop Control Prototype

Responsive mobile & tablet web application prototype focused on **EA configuration, Master Plan selection, Indicator tuning, Start/Stop control, Notifications, and Admin-only customer registration** (no charts or live market price feeds).

**Live prototype:** https://eabym.vercel.app

> Prototype only: every account, plan, order and notification is mock data kept in browser memory (it resets on reload). Nothing is sent to a server or a broker.

## Core Flows

- **Login with Automatic Role Detection**
  - Detects `Admin` vs `Customer` automatically on sign-in
  - `Admin` (`admin@eabym.io` / `admin123`): routes to Admin Register & Customer Plan Entitlement Console
  - `Customer`: routes to EA Control Dashboard with strict data isolation and only Admin-granted Plans
- **Admin-Only Register & Plan Permissions**
  - Register new customers with initial login credentials, broker/account binding, and per-customer Master Plan entitlements
  - Toggle customer Plan access and Active/Suspended status live
- **EA Control & Start/Stop (Dashboard)**
  - Start / Soft Stop (no new entries) / Stop / Emergency Close All with Pre-Start Safety Checklist
  - Active Config Summary (Plan, Core & Add-on Indicators, Risk Guard) + Control & Sync Log + Open Order management
- **Technical Config**
  - Displays only Master Trade Plans granted by Admin
  - Tune Core Indicator parameters and toggle Add-on filter Indicators + Risk Guard (Auto % Risk / Fixed Lot, Max Daily Loss, News & Session Filter)
- **Profile & Notifications**
  - User Profile, Broker & VPS connection test, Account metrics, Trading summary & order history
  - Categorized Notification feed + Push/LINE/Telegram/Email channels & threshold rules

## Scripts

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # type-check, then bundle into dist/
```

## Deployment (Vercel)

- The Vercel project `eabym` is connected to this repository.
- A push or merge to `main` deploys to Production: https://eabym.vercel.app
- A push to any other branch, or a pull request, gets a Preview deployment (sign-in to Vercel required).
- Build settings are pinned in `vercel.json`: Framework *Other*, install `npm ci`, build `npm run build`, output `dist`.
