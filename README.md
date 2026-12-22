# Certificate Management System — Demo Prototype

This project is an independent React/Vite certificate editor prototype. It is **not affiliated with, operated by, or endorsed by the Government of Andhra Pradesh or Andhra Pradesh Police**. It does not issue digitally signed certificates and it does not provide official verification.

## Included in this version

- Fictional sample data and persistent Demo / Prototype warnings.
- All five heading lines can be edited in the form. Lines 1 and 3 show your own institute name and certificate title. They go back to the demo text while any heading, the centre name or the signature has police or government wording.
- Browser-local IndexedDB records for offline demo use.
- Optional Supabase Auth login with Google OAuth or email magic link.
- Supabase PostgreSQL certificate records protected by Row Level Security.
- Public read-only QR verification through a `SECURITY DEFINER` RPC.
- Certificate lifecycle states: `active`, `revoked`, and `expired`.
- Audit-log table for publish and revoke events.
- QR generation after publishing a record.
- Telugu/English navigation toggle, About & Safety page, and security headers.

## Run locally

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
```

## Configure the real backend and login

This frontend uses **Supabase** because it provides PostgreSQL, Auth, RLS, and a public RPC in one service.

1. Create a project at [supabase.com](https://supabase.com).
2. In Supabase **SQL Editor**, run [`supabase/schema.sql`](./supabase/schema.sql).
3. Install the Supabase CLI, link the project, and deploy the server-side signing function:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set APP_ORIGIN=https://YOUR_DOMAIN.example CERTIFICATE_SIGNING_SECRET="a-long-random-secret"
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"
supabase functions deploy publish-certificate --no-verify-jwt
```

The function validates the caller's Supabase session and keeps the service-role key and signing secret server-side.

4. In Supabase Auth → Providers, enable Google if you want Google login. Add your deployed URL to the provider's redirect allow-list. Email magic-link login can be enabled without a third-party provider.
5. Copy the project URL and public anon key from Supabase Project Settings → API.
6. Create a local `.env.local` from `.env.example`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

7. Configure the same two `VITE_` variables in the Vercel project Environment Variables for Preview and Production, then redeploy.
8. Leave the Supabase service-role key only in a server-side secret or Edge Function. **Never put it in `VITE_` variables or client code.**

When the variables are absent, the app intentionally remains in local demo mode. When they are present, login uses Supabase Auth and publishing writes to the database.

## QR verification flow

1. A signed-in user edits a record and selects **Preview**.
2. **Publish & generate QR** calls `publishCertificate()` in `src/lib/remoteCertificates.ts`.
3. The authenticated Edge Function creates a random `verification_token`, signs the canonical payload with HMAC-SHA-256, stores the certificate snapshot, and inserts an audit event.
4. The app creates a QR code containing the current site URL plus `?verify=<token>`.
5. A recipient opens that URL. The app renders `VerifyCertificatePanel` without requiring login.
6. The panel calls the `verify_certificate(uuid)` RPC. The RPC returns only public fields and the stored payload; it does not expose owner IDs or arbitrary table access.

The verification result is an application-database match, **not government authentication**. For real official use, the issuing institution must authorize the workflow, branding, signing process, and data fields.

When Supabase variables are not configured, **Publish & generate QR** remains available in demo mode. It encodes only a filtered public payload into the demo link, so a copied QR URL can be opened and verified in another browser or device without a shared database. This is a demo transport format, not a signed production credential; configure Supabase for production signing, revocation, audit logs, and server-backed verification.

The authenticated workspace includes a **Profile** screen with the user's email, authentication provider, role, account status, and institution/tenant identifier when available. Logout signs out of the remote Supabase session when configured, clears local auth/session state, removes the current user's draft, resets transient UI state, and returns to the login boundary.

## Cards page

**Save card** on the Aadhaar OCR page saves the filled certificate and lists it on the **Cards** page with its preview, link and QR. The page can be searched by name, address, date of birth, PIN code or application number.

- The certificate record is marked `source: 'ocr'` and is saved like any other certificate, so its card appears on every device the user signs in on.
- The address on a card has six parts: door number, village, panchayati, mandal, district and PIN code. Street and landmark are not read from the card. State is read for the certificate text only. Most cards do not print the panchayati, so it can be typed on the OCR page or on the card.
- An address field is filled only with a value that is valid for it. State and District must be known names. Village, Mandal and Panchayati must read clearly as a name, without street, label or number text. Door No. must have the form of a door number. Anything else stays empty and is marked in red, to be typed by hand. Amber means "check this".
- The address part of the photo is read a second time on its own, in English only, and the two readings are compared. Where they differ, the number printed on the Telugu side or the place lists decide.
- Place lists: `public/places/*.json` has post offices and mandals by PIN code for Andhra Pradesh and Telangana (India Post data from the npm package `@optiwari.india/pincode-india`, MIT License, Copyright (c) 2026 optiwariindia). `src/data/districts.json` has district names, old and new, from [TheMapsDaily](https://themapsdaily.com), CC BY 4.0, joined with the India Post names.
- Date of birth, gender, panchayati and PIN code are not on the certificate. They stay on the device that scanned the card, encrypted with AES-GCM in `OcrDetailsDB` (`src/db/ocrDetails.ts`), and are never part of the published record.
- The card photo and the Aadhaar number are not saved.
- Saving a card publishes its certificate: anyone who has the link can see it. Deleting the card deletes the certificate and stops the link.

## Roles, status, and audit logs

The SQL creates `profiles.role` with `user` and `admin` values. New users receive `user` by default. Promote an administrator only through a protected operational process; do not let a browser form set its own role. The current client allows an owner to revoke their own certificate. For institution-wide admin actions, add an authenticated server-side Edge Function that checks `profiles.role = 'admin'` before revoking or exporting records.

The certificate status values are `active`, `revoked`, and `expired`. The database stores status, issue date, expiry date, and an immutable verification token. Add a scheduled server-side job or Edge Function to mark expired records; do not depend on an open browser tab for lifecycle updates.

## Production security checklist

- Keep RLS enabled and test every policy with an unprivileged user.
- Use Supabase Auth email confirmation, MFA, CAPTCHA, and provider redirect allow-lists where appropriate.
- Put rate limiting/CAPTCHA in front of public verification, preferably through an Edge Function or a hosting/WAF rule.
- Validate and minimize the public payload; do not publish Aadhaar numbers, full addresses, signatures, or other sensitive data.
- Keep service-role keys server-side only. Rotate leaked keys immediately.
- Keep `CERTIFICATE_SIGNING_SECRET` only in the Edge Function secret store and rotate it under a documented key-rotation plan.
- Enable database backups and review Supabase audit/auth logs.
- Configure CSP, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` at the hosting layer. `vercel.json` includes a baseline configuration.
- Obtain written permission before using government emblems, department names, or official workflows.

## Files added for the backend feature

- `supabase/schema.sql` — tables, RLS policies, public verification RPC, profile roles, and audit logs.
- `supabase/functions/publish-certificate/index.ts` — authenticated server-side signing and publish function.
- `src/lib/supabase.ts` — browser-safe Supabase client.
- `src/lib/remoteCertificates.ts` — publish, verify, revoke, and QR URL helpers.
- `src/components/QRCodeVerification.tsx` — publish action and QR generation.
- `src/components/VerifyCertificatePanel.tsx` — public verification UI.

## Data boundary

Browser-local records are separate from Supabase records. The local demo login is not production authentication. Do not enter Aadhaar numbers, passwords, OTPs, bank details, or real sensitive documents unless you have completed a formal privacy/security review.
