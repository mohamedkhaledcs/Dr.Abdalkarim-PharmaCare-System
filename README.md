# Dr. Abdalkarim PharmaCare System

A pharmacy management system built for one pharmacy in Egypt. It has three parts: a storefront where customers order medicines online, a cashier screen for selling at the counter, and an admin dashboard for products, stock, orders and users.

Built with Next.js, TypeScript and Supabase.

## Features

**Storefront**
- Home page with search, featured products and category filters
- Search by Arabic or English name, with typo tolerance
- Product pages with description, usage, dosage, stock and box and strip prices
- Cart, checkout and order confirmation
- Order history on the profile page

**Cashier**
- Search a medicine and add it to the sale by box or by strip
- The strip price is calculated from the box price and the number of strips in the box
- Running total and a printed receipt

**Admin dashboard**
- Add, edit and delete products, with price, stock and strips per box
- Review orders and change their status
- Manage users and roles

**Accounts**
- Register, sign in, forgot password and reset password
- Three roles: admin, cashier and user
- Passwords hashed with bcrypt, sessions signed with JWT

**Offline mode**
- Products and sales are cached in IndexedDB
- Sales made offline are synced when the connection comes back

**Operations**
- `GET /api/health` reports whether the app is reading from Supabase or from the bundled data file
- `GET /api/products`, `/api/products/[id]` and `/api/products/search` serve the catalog

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 14, App Router |
| Language | TypeScript |
| UI | React 18, Tailwind CSS |
| State | Zustand |
| Database | Supabase (Postgres) |
| Offline store | IndexedDB |
| Auth | bcryptjs, jsonwebtoken |
| Email | nodemailer |

## Project structure

```
src/app          pages and API routes
src/components   UI components
src/server       controllers, services and repositories
src/lib          Supabase client and IndexedDB helpers
src/store        Zustand stores
src/services     client side API and sync services
src/types        shared TypeScript types
data             products.json, used when the database is not connected
docs             setup, database and testing guides
scripts          one off data scripts
```

## Getting started

```bash
npm install
npm run dev
```

The app runs on http://localhost:3000.

## Environment variables

Copy `.env.example` to `.env.local` and fill it in.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key, used in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only key, used by the API routes |
| `JWT_SECRET` | Secret used to sign session tokens |
| `ADMIN_REGISTER_CODE` | Code required to create an admin account |
| `NEXT_PUBLIC_APP_URL` | Public URL, used in password reset links |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` | SMTP account used for password reset emails |

## Database

1. Create a project on Supabase.
2. Open the SQL editor and run `schema.sql`, then `data.sql` to load the starting catalog.
3. Add the project URL and keys to `.env.local`.

If Supabase is not configured, the API falls back to `data/products.json`, so the storefront still works with the bundled catalog.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | ESLint |

## Code style

The code is formatted with Prettier using `.prettierrc`: no semicolons, single quotes, two space indent, 100 columns. Run `npx prettier --write "src/**/*.{ts,tsx,css}"` before committing.

## Author

Mohamed Khaled
