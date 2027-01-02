# Security notes

What this pass changed, and the steps that have to happen in Supabase and on
GitHub rather than in the code.

## What the code does now

- **The signing key has no fallback in production.** `src/server/services/authService.ts`
  used to sign and verify every login token with `process.env.JWT_SECRET ||
  'your-secret-key-change-this'`. That string is in the repository, so anyone
  could sign a token for any account and any role. A production build now
  refuses to issue tokens unless `JWT_SECRET` is at least 32 characters. Local
  development still runs with a placeholder.
- **Tokens are verified with one algorithm** (`HS256`), so a token cannot ask to
  be checked some other way.
- **Password reset stores a hash.** `/api/auth/reset-password` saved the new
  password as typed. It now bcrypt-hashes it the same way sign-in does, and the
  reset code itself is 32 random bytes kept as a SHA-256 hash in
  `data/reset_tokens.json`, so a copy of that file cannot be used to take an
  account over.
- **The doors slow down.** Sign-in, forgot-password, reset-password and the
  prescription upload are rate limited per client and per address
  (`src/server/lib/rateLimit.ts`). It is an in-process counter, which stops a
  script on one instance; a shared store is the next step if the app ever runs
  on several.
- **Orders are validated on the server.** Each line must be a real product, a
  whole number between 1 and 99, and duplicates are added together. The payment
  method must be one of the three the shop offers, and an order status can only
  be one of the three the dashboard shows.
- **Uploads are checked by their bytes.** The prescription route accepted
  whatever type the browser claimed. It now reads the first bytes and rejects
  anything that is not a JPEG, PNG, WebP or HEIC image.
- **An order slip looked up by its invoice number needs a staff login.**
  `/api/orders/[id]/slip` accepted either the order's uuid or its invoice number,
  and the invoice number is a date plus a daily counter, so 0001, 0002, 0003
  walked through every order of the day and returned the customer's phone,
  address and basket. Only the uuid path is public now, which is what the
  printed QR carries.
- **Response headers** (`next.config.js`): no MIME sniffing, no framing, no
  referrer leaking, camera allowed only to this site.

## Run this once in Supabase

`schema.sql` never enabled Row Level Security, and nothing in the repository
adds policies. The anon key ships in the browser bundle by design, so while RLS
is off, that key reads and writes every table: users and their password hashes,
orders with phone numbers and addresses, prescriptions, and the takings.

1. Supabase dashboard -> SQL Editor -> paste `supabase/rls.sql` -> Run.
   Every table in the app is reachable only through the server's service_role
   key, so RLS with no policies is exactly right: the server keeps working and
   the public key gets nothing.
2. The last statement in that file makes the `prescriptions` storage bucket
   private. Photos are already served through short-lived signed links.

## Set these in the deployment

- `JWT_SECRET` - 32+ random characters. `openssl rand -base64 48` prints one.
  Without it a production build will not issue tokens (that is the point).
- `SUPABASE_SERVICE_ROLE_KEY` stays server-side only. It is never sent to the
  browser: every use of it is inside `src/app/api/*`.

## Repository history

`.env` was never committed, and no service_role key is in the history. What is
in the first commit is a `.next/` build folder, and it carries the project's
**anon** key. That key is public anyway, which is why the RLS step above is the
real fix. If you still want the build folder out of the history:

```bash
git clone https://github.com/mohamedkhaledcs/Dr.Abdalkarim-PharmaCare-System.git
cd Dr.Abdalkarim-PharmaCare-System
git filter-repo --path .next --invert-paths
git push --force
```

`git filter-repo` rewrites every commit, so do it before anyone else clones the
repository. The alternative is to leave it: the build folder is harmless once
RLS is on.
