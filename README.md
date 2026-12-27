# Certificate Management System - Prototype

An editor for creating certificates, publishing them and checking them with a QR code.

**[Open the live app](https://certifacte-chi.vercel.app/)** | [More projects by Guravaiah Kukka](https://guravaportfolio.vercel.app/)

- An editor that creates certificates, publishes them and lets anyone look one up with a QR code.
- Records in PostgreSQL behind Row-Level Security, with a log of each publish and revoke.

**Built with:** React.js, TypeScript, Supabase, PostgreSQL, Tailwind CSS

This project is an independent React/Vite certificate editor prototype. It is **not affiliated with, operated by, or endorsed by the Government of Andhra Pradesh or Andhra Pradesh Police**. It does not issue digitally signed certificates and it does not provide official verification.

## Project Architecture Guide (read this before making changes)

This section is the internal developer map of the codebase: what each file does, how data flows, and which file to touch for a given type of change. Keep it up to date whenever the architecture changes.

### Tech stack

- **React 19 + Vite 6 + TypeScript**, Tailwind v4 (via `@tailwindcss/vite`) for styling.
- **IndexedDB** (browser-local) for offline/demo certificate storage — no backend required to run.
- **Supabase** (optional) for real Auth, Postgres storage, RLS, an Edge Function, and public QR verification. The app runs in local demo mode automatically when `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` are absent (see [`src/lib/supabase.ts`](/src/lib/supabase.ts)).
- **html2canvas / html2canvas-pro + jsPDF** for high-DPI PDF export; **Tesseract.js** for in-browser Aadhaar OCR; **qrcode** + **jsbarcode** for QR/barcode generation.
- Entry point: [`src/main.tsx`](/src/main.tsx) → [`src/App.tsx`](/src/App.tsx) (single-page app, no router — view switching is done via local React state, see below).

### Top-level data model ([`src/types.ts`](/src/types.ts))

Everything in the app revolves around one object: **`CertificateRecord`**. It bundles:

- `defaultData` — static headings/labels printed on the certificate (department name, Telugu headings, note text, kinship phrase choice, etc.).
- `userApllicationData` — application number, dates, barcode value/image (note the legacy typo `userApllicationData`, kept for backward compatibility with existing saved records — do not "fix" the spelling without a migration).
- `approvalCommentSubject` — the applicant's structured identity fields (name, age, village, district, state, occupation, reason).
- `approvalCommnet` — the printed approval paragraph's fields (again, legacy spelling `Commnet` kept intentionally).
- `signatureData`, `images` (all logos/badges/signature/barcode URLs), `theme`, `border` (incl. `innerFrame`), `layout` (`CertificateLayoutConfig` — per-element `ElementLayout` position/typography overrides keyed by element id, plus `canvas` size).
- `status`: `Draft | Saved | Active | Revoked | Expired`; `printStatus` / `lastPrinted` track print history; `draftOriginalId` links an autosave draft back to the real record it was edited from.

`UserProfile` models the signed-in user (`authProvider`: google/email/magic_link/guest; `role`, `accountStatus`, `institutionId`).

`ViewType` is the union of every screen the app can show: `'new' | 'preview' | 'layout' | 'records' | 'last-output' | 'themes' | 'images' | 'print-settings' | 'info' | 'verify' | 'profile' | 'aadhaar-ocr'`.

### App shell & navigation ([`src/App.tsx`](/src/App.tsx))

`App.tsx` is the single state owner (~800 lines). No router/redux — it holds `currentView: ViewType` and switches which component renders in `<main>` with plain conditionals. Key state: `currentUser`, `currentRecord` (the record being edited/previewed), `records` (full list), `lastOutputRecord`, `printSettings`, `toasts`.

- **Auth**: on mount, if Supabase is configured it subscribes to `supabase.auth.onAuthStateChange`; otherwise it falls back to a `localStorage`-persisted demo user (`AUTH_USER_KEY = 'certificateAuthUser'`). `LoginView` renders when `currentUser` is null; `VerifyCertificatePanel` renders standalone whenever the URL has a `?verify=` query param (public route, no login required) — checked before the login gate.
- **Data loading**: `initializeDatabase()` (IndexedDB) seeds/loads local records; if Supabase is configured, remote records from `getRemoteCertificates()` replace the local list as the source of truth for that user.
- **Persistence**: `persistRecord()` always writes to IndexedDB first, then mirrors to Supabase (`saveRemoteCertificate`) when configured — IndexedDB is therefore always the durable local cache even in remote mode.
- **Navigation** ([`src/components/Navigation.tsx`](/src/components/Navigation.tsx)): top header + nav items array (`new`, `layout`, `images`, `preview`, `records`, `verify`, `profile`, `info`, `aadhaar-ocr`) with an English/Telugu label toggle (`language` state, not persisted). To add a new screen: add a `ViewType` value in `types.ts`, a `navItems` entry here, and a conditional block in `App.tsx`'s `<main>`.

### Storage layers

- **Local**: [`src/db/indexedDB.ts`](/src/db/indexedDB.ts) — DB `CertificateManagerDB` v2, store `certificates` (keyPath `id`) + `images`. Draft autosave uses a synthetic id `certificate_draft_<userId>` (`DRAFT_KEY_PREFIX`) so it never shows up in `getAllCertificates()`. `stripLegacySampleValues()` scrubs old hardcoded `SAMPLE-0001`/`DEMO-0001` placeholder values from anything loaded from storage — new records should never ship with fake-looking prefilled IDs.
- **Remote**: [`src/lib/remoteCertificates.ts`](/src/lib/remoteCertificates.ts) talks to Supabase tables `certificates`/`audit_logs` and the `verify_certificate` RPC/`publish-certificate` Edge Function defined in [`supabase/schema.sql`](/supabase/schema.sql) and [`supabase/functions/publish-certificate`](/supabase/functions/publish-certificate). Table RLS restricts rows to `owner_id = auth.uid()`; public verification only ever goes through the `SECURITY DEFINER` RPC, never a broad table grant.
- **Demo QR without Supabase**: `publishLocalCertificate()`/`verifyLocalCertificate()` encode/decode a filtered public payload into a `demo-<base64>` token stored in `localStorage`, so a copied QR link is portable across devices without a shared DB.

### Certificate rendering pipeline

`CertificateDocument` ([`src/components/CertificateDocument.tsx`](/src/components/CertificateDocument.tsx)) → `CertificateView` ([`src/components/CertificateView.tsx`](/src/components/CertificateView.tsx), the big ~ long file that actually lays out every printed field, logo, border, watermark). Canonical certificate size is fixed at `CERTIFICATE_WIDTH_PX = 860`, `CERTIFICATE_HEIGHT_PX = 1215` ([`src/utils/certificateDimensions.ts`](/src/utils/certificateDimensions.ts)) — **the live preview is always this size scaled down** (`useResponsiveScale` hook, [`src/hooks/useResponsiveScale.ts`](/src/hooks/useResponsiveScale.ts)) while Print/PDF render at 1:1 before rasterizing. If you change certificate text/field positions, do it through `layout`/`ElementLayout` overrides or `CertificateView`, not by changing these constants casually — PDF export, print, layout editor, and mini-preview all depend on this fixed box.

- [`src/utils/templateEngine.ts`](/src/utils/templateEngine.ts) — plain string formatting helpers for the printed description/approval paragraphs (`formatDescriptionText`, `formatApprovalCommentText`), DOM `setElementText`/`setElementImage` helpers used by the legacy/manual-DOM paths.
- [`src/utils/layoutConstants.ts`](/src/utils/layoutConstants.ts) — `CURATED_FONTS` (numbered font list shown in the Layout Editor), `EDITABLE_ELEMENTS` (registry of every draggable/typographic element id + its default), `CANVAS_PRESETS`, `getDefaultLayoutConfig()`.
- [`src/components/LayoutEditor.tsx`](/src/components/LayoutEditor.tsx) — the visual drag/position/typography editor over `ElementLayout` entries, with its own undo/redo history stack (`history`/`historyIndex`), zoom, and a Canvas tab for page size presets.
- [`src/components/ThemeManager.tsx`](/src/components/ThemeManager.tsx) + [`src/utils/borderPresets.ts`](/src/utils/borderPresets.ts) — `BORDER_PRESETS` (named government-style border presets with CSS gradient "band stops"), inner-frame settings, theme backgrounds. To add a new border/theme preset, add an entry to `BORDER_PRESETS` (or the theme id list in `types.ts` + `ThemeManager`'s name-mapping) — `CertificateView` reads `border.presetId`/`theme.id` to render it.
- [`src/components/ImageManager.tsx`](/src/components/ImageManager.tsx) — per-slot logo/badge/signature/border image upload or URL. Supported logo uploads are background-removed in the browser with `@imgly/background-removal`; border uploads keep using [`src/utils/frameImage.ts`](/src/utils/frameImage.ts) to create a transparent-center frame.
- [`src/utils/imageUploads.ts`](/src/utils/imageUploads.ts) — shared file validation and browser-only image processing. Certificate logo uploads use the AI remover; the Certificate Form signature uploader uses an adaptive brightness/contrast cleanup that preserves ink, with strength and ink-color controls. Aadhaar OCR and other upload flows are unchanged.
- [`src/utils/barcodeGenerator.ts`](/src/utils/barcodeGenerator.ts) — CODE128 barcode PNG generation from the application number (used unless `useManualBarcodeImage` is set).

### Print / PDF export ([`src/utils/pdfExport.tsx`](/src/utils/pdfExport.tsx))

Renders an off-screen full-resolution `CertificateView` via `createRoot`, waits for fonts/images, rasterizes with html2canvas(-pro), then either feeds the image into `jsPDF` (`exportDocumentToPDF`) or prints a real DOM copy (`printCertificateNativeDOM`). DPI/scale is resolved per-device (`resolveTargetDpi`/`resolveRasterScale`) — **touch/mobile devices are deliberately capped at 400 DPI** because phone browsers return a blank canvas above ~16.7 MP; don't raise the touch-device cap without testing on an actual phone. `validateDocumentLayout`/`autoFitRecordElements` (also in this file) back the Layout Editor's "fit check"/auto-fit tools. [`src/components/PDFExportModal.tsx`](/src/components/PDFExportModal.tsx) and [`src/components/PrintPreviewModal.tsx`](/src/components/PrintPreviewModal.tsx) are the user-facing dialogs; [`src/components/PrintSettings.tsx`](/src/components/PrintSettings.tsx) stores calibration offsets (`x`/`y`/`scale` in mm/%) in `localStorage` (`certificatePrintSettings`).

### QR publish & verify flow

[`src/components/QRCodeVerification.tsx`](/src/components/QRCodeVerification.tsx) (shown under the Preview view) calls `publishCertificate()` (Supabase) or `publishLocalCertificate()` (demo) from `remoteCertificates.ts`, then renders a `qrcode` data URL for the resulting URL. [`src/components/VerifyCertificatePanel.tsx`](/src/components/VerifyCertificatePanel.tsx) is the public, login-free verification screen (reachable both as a nav item and automatically via `?verify=<token>` in the URL) — it renders the full certificate visual when the verified payload is a complete `CertificateRecord` (production mode), or a plain field list for the filtered demo payload. [`api/share.js`](/api/share.js) is a separate Vercel serverless function (not part of the Vite bundle) that serves an Open Graph/crawler-friendly HTML page for shared verification links before redirecting into the real `/?verify=` app route.

### Aadhaar OCR autofill ([`src/components/AadhaarOCRView.tsx`](/src/components/AadhaarOCRView.tsx))

Upload/capture an Aadhaar photo → [`src/utils/ocrUtils.ts`](/src/utils/ocrUtils.ts) runs Tesseract.js (assets self-hosted under `public/tesseract` so it still works if the CDN is blocked) → [`src/utils/aadhaarParser.ts`](/src/utils/aadhaarParser.ts) regex-parses the raw OCR text into structured fields (name/DOB/gender/relation/address), **never storing the Aadhaar number itself** (only last 4 digits, `aadhaarLast4`) → [`src/utils/certificateAutoPopulate.ts`](/src/utils/certificateAutoPopulate.ts)'s `applyAadhaarToRecord()` writes the parsed values into the current `CertificateRecord` through the same `applyCommonField`/`applyCommonDate` helpers used by the manual form ([`src/components/CommonFields.tsx`](/src/components/CommonFields.tsx)), so OCR and manual typing always stay in sync for fields that are printed in more than one place (name, age, village, district, state).

### Other components

- [`src/components/CertificateForm.tsx`](/src/components/CertificateForm.tsx) — the full manual data-entry form (~500+ lines); has its own 30s autosave-to-draft timer and crash-recovery banner (`getDraft`/`saveDraft`/`deleteDraft`).
- [`src/components/SavedRecords.tsx`](/src/components/SavedRecords.tsx) — searchable list of saved records (view/edit/print/export/delete).
- [`src/components/CertificateMiniPreview.tsx`](/src/components/CertificateMiniPreview.tsx) — small thumbnail-scale preview used inside Print Settings / Verify panel.
- [`src/components/Toast.tsx`](/src/components/Toast.tsx) — global toast notifications, driven by `App.tsx`'s `addToast`.
- [`src/components/DeleteConfirmModal.tsx`](/src/components/DeleteConfirmModal.tsx) — confirm-before-delete dialog for saved records.
- [`src/components/InfoPanel.tsx`](/src/components/InfoPanel.tsx) — static "About & Safety" / demo-disclaimer page (English + Telugu).
- [`src/components/UserProfileView.tsx`](/src/components/UserProfileView.tsx) — read-only profile card (name/email/provider/role/status) + logout.

### Quick reference: "I need to change X"

| You want to… | Touch this |
| --- | --- |
| Add/rename a printed certificate field | `types.ts` (data shape) → `CertificateForm.tsx` (input) → `CertificateView.tsx` (render) → `layoutConstants.ts` (`EDITABLE_ELEMENTS`, if it should be draggable in the Layout Editor) |
| Add a new nav screen/view | `types.ts` (`ViewType`) → `Navigation.tsx` (`navItems`) → `App.tsx` (`<main>` conditional block) |
| Add a new border/theme preset | `borderPresets.ts` (`BORDER_PRESETS`) or `types.ts` `ThemeStyle` + `ThemeManager.tsx` name mapping |
| Change certificate page size/aspect ratio | `certificateDimensions.ts` constants — verify Layout Editor, PDF export, and print preview still agree |
| Change PDF/print quality or DPI | `utils/pdfExport.tsx` (`resolveTargetDpi`/`resolveRasterScale`) — retest on a touch device |
| Change what's publicly visible on a verified/shared certificate | `remoteCertificates.ts` (`publicPayload`) and `supabase/schema.sql` (`verify_certificate` RPC) together |
| Change Aadhaar OCR field mapping | `aadhaarParser.ts` (parsing/regex) and/or `certificateAutoPopulate.ts` (how parsed fields map onto the record) |
| Change local/offline storage behaviour | `db/indexedDB.ts` |
| Change Supabase remote storage/auth behaviour | `lib/supabase.ts`, `lib/remoteCertificates.ts`, `supabase/schema.sql`, `supabase/functions/publish-certificate` |

## Included in this version

- Fictional sample data and persistent Demo / Prototype warnings.
- All five heading lines can be edited in the form. Lines 1 and 3 always show your own institute name and certificate title exactly as typed; they only fall back to the demo text when left unset.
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

The first logo background removal downloads the AI model assets on demand; subsequent use is faster. Images are processed in the browser and are not sent to the model service.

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
