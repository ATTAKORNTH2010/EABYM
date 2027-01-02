# EABYM — Smart EA Config & Start/Stop Control

Responsive mobile & tablet web application focused on **EA configuration, Master Plan selection, Indicator tuning, Start/Stop control, Notifications, and customer registration approved by an Admin** (no charts or live market price feeds).

**Production:** https://eabym.vercel.app

> Sign-in, Trading by Plan, Profile, Admin Register and the Setup Plan Cockpit run on the database through the API in `server/` ([docs/api.md](docs/api.md), in Thai). The Dashboard, Technical and Notifications screens still run on sample data kept in browser memory: they are hidden in Production, and marked as sample data on Previews. An account on Exness's own platform is read with a read-only API key. The code in `server/strategy/` works out signals, stop loss, take profit and lot from a Plan ([docs/strategy.md](docs/strategy.md), in Thai). It runs each time a bar closes, and what it finds is only recorded: nothing places orders, and MT4/MT5 is not connected.

## Core Flows

- **Login with Automatic Role Detection**
  - Detects `Admin` vs `Customer` automatically on sign-in
  - `Admin`: routes to Admin Register & Customer Plan Entitlement Console
  - `Customer`: routes to their Profile, which opens with the Plans an Admin granted, with strict data isolation
- **Admin Register & Plan Permissions**
  - Register new customers with a one-time temporary password and per-customer Master Plan entitlements. Customers connect their own Exness account on the Profile page
  - People can also sign up themselves on the sign-in page. They cannot sign in until an Admin approves the request in Admin Register and sets their package, expiry date and Plans
  - The first Admin is created with `npm run admin:create`
  - Toggle customer Plan access and Active/Suspended status live
- **Setup Plan Cockpit (Admin only)**
  - Create, edit, clone and delete Master Plans on one screen with five sections (bays): plan identity & symbols, candlestick patterns, price action & multi-timeframe, indicators, and the day-trader risk gate
  - Built-in library: 14 candlestick patterns, 3 multi-timeframe weight profiles and 12 indicators. The candlestick, price action and risk settings follow the knowledge docs in this repository: [Basic-Trade](Basic-Trade/KnowledgeBase.md) and [day-trader-skill](day-trader-skill/knowledge.md)
  - One indicator per Plan is the trigger that opens an order, and every other indicator that is on has to agree. The Cockpit spells the rules out, and does not save a Plan that could not open one
  - Shows the break-even win rate for the chosen R:R, and warns how many customers lose access before a Plan is deleted
  - New Plans appear in Admin Register, ready to be granted to customers
  - Comes with ten Plans, each for a market of its own, from a fresh trend to a quiet Asian morning ([docs/strategy.md](docs/strategy.md#plan-ตั้งต้น-10-แบบ)). None of them has been tested for profit
- **Trading by Plan**
  - A customer picks a granted Plan, with what it does and when to use it next to it, and a market (Asia, London, New York, two in a row, or the whole week), and starts it on their own Exness account while that market is open
  - It stops by itself when the market closes, and at any time by hand
  - Vercel Schedules and Queues have the running Plans checked seconds after a bar of the Plan's timeframe closes (M15, H1 or H4)
  - Shows every signal with its lot, stop loss and take profit, or the reason why it would not be an order. Recording only: no order is sent
- **EA Control & Start/Stop (Dashboard)**
  - Start / Soft Stop (no new entries) / Stop / Emergency Close All with Pre-Start Safety Checklist
  - Active Config Summary (Plan, Core & Add-on Indicators, Risk Guard) + Control & Sync Log + Open Order management
- **Technical Config**
  - Displays only Master Trade Plans granted by Admin
  - Tune Core Indicator parameters and toggle Add-on filter Indicators + Risk Guard (Auto % Risk / Fixed Lot, Max Daily Loss, minimum R:R, max trades per day, flat-by time, News & Session Filter)
  - Save the tuned Indicators and Risk Guard as a named Personal Plan, switch between Personal Plans, or reset to the Master Plan values at any time
- **Profile & Notifications**
  - Granted Plans, User Profile, Exness account connection (read-only API key), Account metrics, open orders, Trading summary & order history
  - Categorized Notification feed + Push/LINE/Telegram/Email channels & threshold rules

## Scripts

```bash
npm install
npm run dev        # http://localhost:5173, the site and its API
npm run build      # type-check, then bundle into dist/ as for Production
npm run api:test   # API tests on a temporary database
npm run strategy:test  # tests of the signals and the order size, without a database
```

## Database

The production version keeps its data in Neon Postgres. Five screens use it through the API so far.

[docs/database.md](docs/database.md) (in Thai) maps every screen to its tables and covers setup, the `db:*` scripts and changing the schema. [docs/api.md](docs/api.md) (in Thai) covers sign-in, the API addresses and the first Admin.

## Deployment (Vercel)

- The Vercel project `eabym` is connected to this repository.
- A push or merge to `main` deploys to Production: https://eabym.vercel.app
- A push to any other branch, or a pull request, gets a Preview deployment (sign-in to Vercel required).
- Build settings are pinned in `vercel.json`: Framework *Other*, install `npm ci`, build `npm run build && npm run db:migrate`, output `dist`.
- Production has its own database. Previews share another one, with sample data.
