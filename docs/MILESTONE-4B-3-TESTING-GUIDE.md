# FixFlow — Milestone 4B.3 Manual End-to-End Testing Guide

This guide walks through live authenticated verification of **FixFlow Web (`F:/apps/web`)** and **FixFlow Android (`F:/apps/mobile`)** using real Supabase user accounts, browser cookie sessions, and Android Bearer JWT authentication.

> **Security Rule**: Never place `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, or `CRON_SECRET` in `F:/apps/mobile/.env*`, Git commits, screenshots, or logs.

---

## 1. Required Environment Variables

### Web (`F:/apps/web/.env.local`)
Copy `F:/apps/web/.env.example` and populate at minimum the public keys:

```env
NEXT_PUBLIC_SUPABASE_URL=https://bkcwzfrewebwmpvpjfxm.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>

# Optional server-only integrations (never exposed to browser or mobile)
SUPABASE_SECRET_KEY=<optional-server-secret-for-admin-outbox-and-audit-writes>
GEMINI_API_KEY=<optional-gemini-api-key-for-ai-triage>
RESEND_API_KEY=<optional-resend-api-key-for-email-delivery>
EMAIL_FROM_ADDRESS=FixFlow <notifications@example.com>
APP_BASE_URL=http://localhost:3000
CRON_SECRET=<optional-random-cron-secret>
```

### Android (`F:/apps/mobile/.env.local`)
Copy `F:/apps/mobile/.env.example` and populate public values only:

```env
EXPO_PUBLIC_SUPABASE_URL=https://bkcwzfrewebwmpvpjfxm.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>

# Android Emulator -> host machine port 3000:
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3000
```

**Android API URL Selection**:
- **Android Emulator** pointing at local Next.js (`localhost:3000`): use `http://10.0.2.2:3000`.
- **Physical Android Device on same Wi-Fi**: use your host machine's LAN IPv4 address (e.g. `http://192.168.1.50:3000`) and ensure Windows Firewall allows port `3000`.
- **Deployed Backend**: use the `https://` origin (e.g. `https://app.fixflow.example`).
- **Standalone Direct-Supabase Mode**: leave `EXPO_PUBLIC_API_BASE_URL` empty/unset to run directly against Supabase RLS & RPCs (AI classification `/api/ai/classify` will show an unavailable notice).

*(Note: After editing `.env.local` in `F:/apps/mobile`, restart Metro with `npx expo start -c` so `EXPO_PUBLIC_*` changes are bundled.)*

---

## 2. Starting the Next.js Backend (`F:/apps/web`)

1. Open a terminal in `F:/apps/web`.
2. Verify `/api/health` is reachable or start the server:
   ```powershell
   cd F:\apps\web
   npm run dev
   ```
   *(For production-parity testing: `npm run build` followed by `npm run start`.)*
3. Confirm the server responds at `http://localhost:3000/api/health`:
   ```json
   {"service":"fixflow-api","status":"ok","supabaseConfigured":true}
   ```
- **Failure symptom**: `{"status":"error"}` or `supabaseConfigured: false` indicates missing `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `F:/apps/web/.env.local`.

---

## 3. Starting the Android Expo Development Build (`F:/apps/mobile`)

> Because `expo-image-picker` includes native Android media capabilities, install and launch an **Android development build** on an emulator or physical Android device (Android SDK + `adb` required).

1. Ensure Android SDK, `adb`, and an AVD (Android Virtual Device) are installed (`adb devices` should list your emulator or USB device).
2. Build and install the development client (first run compiles native Android code):
   ```powershell
   cd F:\apps\mobile
   npx expo run:android
   ```
   *(Once installed on the device/emulator, subsequent runs can use `npx expo start --android`.)*
3. Verify on the **Profile** tab (once signed in) that **API Bridge Mode** displays **`Web API (Bearer Token)`** when `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3000` is active.
- **Failure symptoms**:
  - `Unable to reach the FixFlow web API`: Next.js is not running on host port `3000`, `10.0.2.2` was used on a physical device instead of an emulator, or firewall blocked port `3000`.
  - `Invalid EXPO_PUBLIC_API_BASE_URL`: URL uses an unsupported scheme (must be `https://`, `localhost`, `127.0.0.1`, `10.0.2.2`, or `192.168.x.x`).

---

## 4. Creating Test Accounts & Onboarding an Organization

Create accounts through normal signup flows — **never insert roles manually into SQL**.

### Step 4.1 — Create Organization Administrator Account (Org A)
1. Open `http://localhost:3000/signup` in a browser (or **Create Account** in the Android app).
2. Sign up with a real test inbox (e.g., `qa-admin-a+<tag>@yourdomain.com`), full name, and password (`>= 8` chars). Notice signup offers **no role selector**.
3. Open the verification email from Supabase Auth and click the confirmation link.
4. Sign in at `/login` -> you are redirected to `/onboarding`.
5. In **Create Organization**:
   - Name: e.g. `QA Campus Facility`
   - Slug: e.g. `qa-campus-facility`
   - Type: e.g. `College / University`
   - Submit -> Expected result: redirected to `/dashboard/admin` (Web) or the Admin tabs (Android).

### Step 4.2 — Invite Reporter & Technician Accounts (Normal Flow)
1. As **Org A Admin**, open `http://localhost:3000/dashboard/admin/members`.
2. Under **Invite Members & Pending Invitations**:
   - Enter Reporter email -> select Role **`reporter`** -> create invite.
   - Copy the **One-Time Invitation Link** shown on screen (`/onboarding?invite=<token>`). Extract the `<token>` after `?invite=`.
   - Repeat for Technician email -> select Role **`technician`** -> copy its `<token>`.
3. Register the **Reporter** and **Technician** accounts via `/signup` (or Android **Create Account**), verify their emails, sign in, and join Org A:
   - **Web**: Open `/onboarding?invite=<token>` (or paste the token under Join Organization).
   - **Android**: On **Organization Setup**, choose **Join with Invite**, paste `<token>`, tap **Join Organization**.
4. **Expected result**:
   - Reporter automatically enters **Reporter** tabs (`Home`, `Report`, `My Issues`, `Alerts`, `Profile`).
   - Technician automatically enters **Technician** tabs (`Home`, `Tasks`, `Alerts`, `Profile`).
- **Failure symptom**: `Invite email mismatch` or `Invalid or expired invite` means the signed-in email differs from the invited email, the token was already used, or the link expired.

*(Optional for cross-org tests)*: Repeat Step 4.1 with a second admin email (`Org B Admin`) in a separate workspace (`QA Office B`).

---

## 5. End-to-End Verification Checklist

### Part A — Browser Cookie Authentication (Web)
1. Sign in at `http://localhost:3000/login` as **Org A Admin**.
2. Visit `http://localhost:3000/dashboard/admin` and `http://localhost:3000/dashboard/admin/members`.
   - **Expected**: Page renders without redirect to `/login`; member list loads from `/api/admin/members`.
3. In browser DevTools Network tab (or same browser session), verify `/api/complaints` returns HTTP `200`.
4. Click **Sign Out**.
5. Attempt to navigate directly to `/dashboard/admin` and fetch `/api/complaints`.
   - **Expected**: `/dashboard/admin` redirects to `/login`; `/api/complaints` returns HTTP `401`.
- **Failure symptom**: Dashboard renders stale user data or `/api/complaints` returns `200` after logout.

### Part B — Android Bearer Authentication & Session Persistence
1. Open FixFlow on Android and sign in as **Reporter A**.
2. Confirm **Profile -> API Bridge Mode** shows `Web API (Bearer Token)`.
3. Fully force-close and relaunch the Android app.
   - **Expected**: AsyncStorage restores the Supabase session cleanly without flashing the login form; user stays on Reporter tabs.
4. Open **My Issues** and **Alerts** (calls `GET /api/notifications` with `Authorization: Bearer ...` and Supabase RLS).
   - **Expected**: Notifications and complaints load cleanly without `401`.
5. Tap **Sign Out** on Profile.
   - **Expected**: Redirects to Login screen; relaunching app keeps user logged out.
- **Failure symptom**: App returns to Login on restart (`AsyncStorage` issue) or shows `Your session expired (401)` immediately after valid sign-in (Web `server.ts` Bearer verification error).

### Part C — Full Complaint Lifecycle (Mobile + Web)
1. **Create Complaint & Upload Photo (Android — Reporter A)**:
   - Open **Report** tab, enter Title (`Leaking hallway sink`) and Description (`Water pooling near Room 204`).
   - If `GEMINI_API_KEY` is configured on web, tap **Suggest Category & Priority (AI)** and confirm suggestion applies (edit if desired).
   - Select an optional Department/Location and tap **Select Photos from Gallery** -> pick 1–2 JPEG/PNG images (`<= 10 MB` each).
   - Tap **Submit Complaint**.
   - **Expected**: Ticket created (`FF-0001`), photos uploaded via `/api/complaints/[id]/attachments/upload-url` + `uploadToSignedUrl` + `POST /api/complaints/[id]/attachments`. Opening ticket detail displays attachments via 300-second signed URLs.
2. **Assign Technician (Android or Web — Org A Admin)**:
   - Open the complaint -> select **Technician A** -> tap **Assign Technician**.
   - **Expected**: Complaint status becomes `assigned`; Technician receives assignment alert.
3. **Accept Task, Update Status & Upload Repair Evidence (Android — Technician A)**:
   - Sign in as **Technician A** on Android -> open **Tasks** tab -> tap **Accept Task** on the pending offer.
   - Open complaint details -> enter progress note -> toggle **Internal Staff Note** ON -> tap **Start Work** (`in_progress`).
   - Tap **Upload Repair Evidence Photo** -> upload completion photo -> enter public completion note -> tap **Request Verification** (`awaiting_confirmation`).
   - **Expected**: Status transitions succeed; repair evidence displays in Attachments; `POST /api/complaints/[id]/status` returns `200`.
4. **Verify Internal Note Privacy & Submit Feedback (Android — Reporter A)**:
   - Switch back to **Reporter A** -> open the **Alerts** tab -> tap unread alert -> confirm it marks read and navigates to the complaint.
   - Inspect **Activity Timeline**: **verify the internal staff note (`Start Work`) is NOT visible to the reporter**.
   - Under **Verify Resolution & Rate**, choose 5 stars and tap **Confirm & Close**.
   - **Expected**: Status becomes `closed`; feedback card displays `5/5 · Confirmed Resolved`. Attempts by Technician A to upload repair evidence after `closed` are rejected (`409`).

### Part D — Authorization, Cross-Org Isolation & Error Handling
1. **Reporter / Technician Role Guard**:
   - While signed in as **Reporter A** or **Technician A**, navigate manually or issue an authenticated request to `/api/admin/members` or `/api/invites`.
   - **Expected**: HTTP `403 Forbidden`; mobile remains signed in (does **not** trigger logout).
2. **Cross-Organization Isolation**:
   - Sign in as **Org B Admin** and check **Complaints** / query Org A's complaint ID via API.
   - **Expected**: `0` Org A complaints listed; direct complaint detail / assign returns `404` or `403`.
3. **Deactivated Account Blocking**:
   - As **Org A Admin** on Web (`/dashboard/admin/members`), click **Deactivate** on **Reporter A**.
   - Open FixFlow as **Reporter A** on Web or Android.
   - **Expected**: Web redirects to `/onboarding?deactivated=1` with Sign Out button; Android routes to **Account Deactivated** screen with Sign Out; any API call returns `403`.
4. **5xx / Network Non-Fallback Check (Web API Mode)**:
   - With `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3000` still active on Android, temporarily stop the Next.js server (`Ctrl+C`) and attempt to submit a complaint or mark notifications read.
   - **Expected**: App displays `"Unable to reach the FixFlow web API. Check your network connection and retry."` and **does not** silently write to Supabase directly.
5. **Standalone Direct-Supabase Mode Check**:
   - Temporarily clear `EXPO_PUBLIC_API_BASE_URL=` in `F:/apps/mobile/.env.local`, restart Expo (`npx expo start -c`), verify Profile shows `Standalone Direct-Supabase`, and confirm complaints/tasks/notifications work cleanly via direct Supabase RLS/RPCs.
