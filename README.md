# FixFlow — Maintenance & Complaint Management Mobile App

![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo)
![React Native](https://img.shields.io/badge/React%20Native-0.88.2-61DAFB?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript)
![Supabase](https://img.shields.io/badge/Backend-Supabase%20%2B%20Next.js%20API-3ECF8E?style=flat-square&logo=supabase)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)

**FixFlow Mobile** is the cross-platform mobile companion for **FixFlow**, a multi-tenant facility maintenance and complaint management SaaS platform built for colleges, hostels, apartment societies, and workplaces.

**GitHub Repository:** [github.com/kalpparekh-dev/fixflow-mobile](https://github.com/kalpparekh-dev/fixflow-mobile)

---

## Overview & Problem Solved

Maintenance requests in campuses, hostels, and residential communities frequently get lost in informal chat threads, emails, or paper registers. Reporters lack visibility into repair progress, technicians receive unclear assignments without photos or priority context, and administrators have no unified audit trail or SLA tracking.

FixFlow Mobile brings the core FixFlow workspace to **Reporters**, **Technicians**, and **Administrators** on mobile devices while sharing the exact same **Supabase** database, authentication system, Row-Level Security (RLS) policies, private media storage, and **Next.js** backend APIs as the FixFlow Web platform.

---

## Key Features

### Role-Based Mobile Experience
Navigation tabs, dashboard metrics, and complaint actions adapt dynamically to the authenticated user's organization role (`reporter`, `technician`, or `admin`), while deactivated accounts are locked out with a dedicated status screen.

### Complaint Creation, Search & Tracking
- **Structured Intake:** Reporters submit complaints with title, description, category (`plumbing`, `electrical`, `hvac`, `carpentry`, `it_network`, `housekeeping`, `security`, `general`), priority (`low`, `medium`, `high`, `urgent`), optional department, and optional facility location.
- **Paginated Tracking:** Filter complaints by search query (`ticket_code` or title), status, and priority, with SLA due dates and overdue indicators.
- **Full Audit Timeline:** View status transitions, assignment events, and progress notes on each ticket.

### AI-Assisted Complaint Classification
When connected to the FixFlow Web API (`EXPO_PUBLIC_API_BASE_URL`), Reporters can tap **Suggest Category & Priority (AI)** before submitting a ticket. This sends a Bearer-authenticated request to `POST /api/ai/classify`, which returns a suggested category, priority, recommended department, confidence score, explanation, and optional safety advisory (falling back to deterministic server rules if AI is unavailable). Reporters can review and edit all suggestions prior to submission.

### Technician Assignment & Task Management
- **Admin Dispatch:** Admins can assign or reassign active organization technicians and override complaint statuses directly from complaint details.
- **Assignment Queue:** Technicians view pending, accepted, and in-progress assignments on the **Tasks** tab and can **Accept** or **Decline** pending offers with optional notes.
- **Status Lifecycle:** Accepted technicians can progress tickets through `Start Work` (`in_progress`), `Request Verification` (`awaiting_confirmation`), `Mark Resolved` (`resolved`), and `Resume Work` (for `reopened` tickets).

### Reporter Resolution Verification & Feedback
Once a ticket reaches `awaiting_confirmation` or `resolved`, the owning Reporter can rate the repair (`1–5` stars), leave an optional comment, and either **Confirm & Close** (`closed`) or **Reopen Issue** (`reopened`).

### Photo Attachments & Internal Staff Notes
- Attach up to **5 photos** during complaint submission (up to 20 attachments total per complaint; JPEG, PNG, WEBP, HEIC; max **10 MB** per file) via `expo-image-picker`.
- Technicians can upload **`repair_evidence`** photos and toggle **Internal Staff Notes** that remain hidden from Reporters in both RLS and the UI.
- Private media renders securely via **300-second signed Supabase Storage URLs**.

### In-App Notifications
- Dedicated **Alerts** tab listing organization-scoped notifications with unread count, tap-to-mark-read + deep navigation to the linked complaint, and **Mark All as Read**.

### Locations & QR Context
- **Mobile:** Reporters can tag complaints with active organization **Locations** (formatted as Building · Floor · Room/Name) loaded from Supabase. Mobile submissions record `source: "mobile"`.
- **Web-Only:** Camera-based QR code scanning and QR location prefill routes (`/qr/[token]`), Admin QR poster printing/rotation, email notification preferences, organization settings, member invite/role management, analytics/CSV exports, and audit logs live in the FixFlow Web app and are not implemented in FixFlow Mobile.

---

## Technology Stack

| Layer | Technology | Version / Notes |
| :--- | :--- | :--- |
| **Framework** | React Native + Expo | `react-native 0.88.2`, `expo ~58.1.5` (SDK 58), `react 19.3.0` |
| **Routing** | Expo Router | `~58.1.2` (`expo-router/js-tabs`, `typedRoutes: true`) |
| **Language** | TypeScript | `~6.0.3` (`strict: true`) |
| **Backend & Auth** | Supabase JS | `@supabase/supabase-js ^2.120.0` (Auth, Postgres RLS, Storage, RPCs) |
| **Session Storage** | AsyncStorage | `@react-native-async-storage/async-storage 2.2.0` |
| **Media & UI** | Expo Modules | `expo-image`, `expo-image-picker`, `expo-symbols`, `expo-linking`, `expo-splash-screen`, `expo-status-bar`, `expo-constants`, `expo-device`, `expo-web-browser`, `@expo/ui`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-safe-area-context`, `react-native-screens` |
| **Linting** | ESLint | `eslint ^9.0.0`, `eslint-config-expo ~58.0.4` |

---

## Application Architecture

### Authentication & Route Gating
[`src/app/_layout.tsx`](src/app/_layout.tsx) wraps the app in `SafeAreaProvider`, `ThemeProvider`, and [`AuthProvider`](src/providers/auth-provider.tsx). `AuthNavigationGate` automatically routes users based on verified session state:

1. `unauthenticated` → `/(auth)/login` (plus `signup`, `forgot-password`, `reset-password`, `verify-email` with `fixflow://` deep-link handling)
2. `email_unverified` → `/(auth)/verify-email`
3. `deactivated` or `needs_onboarding` → `/onboarding` (join via invite token, create a workspace, or view deactivation notice)
4. `ready` → `/(app)/(tabs)` with role-gated tabs and `/complaints/[id]` detail stack

Sessions persist in `AsyncStorage` via [`src/lib/supabase.ts`](src/lib/supabase.ts) and automatically refresh tokens when the app returns to the foreground (`AppState`).

### Backend Communication Modes
[`src/lib/api-client.ts`](src/lib/api-client.ts) and [`src/lib/fixflow-service.ts`](src/lib/fixflow-service.ts) support two explicit operating modes controlled by `EXPO_PUBLIC_API_BASE_URL`:

| Mode | Condition | How Requests Work |
| :--- | :--- | :--- |
| **Web API (Bearer Token)** | `EXPO_PUBLIC_API_BASE_URL` is set (`https://` origin or local dev host) | Sends `Authorization: Bearer <access_token>` to FixFlow Next.js API routes: `/api/onboarding/organization`, `/api/invites/accept`, `/api/complaints`, `/api/ai/classify`, `/api/complaints/[id]/attachments/upload-url`, `/api/complaints/[id]/attachments`, `/api/complaints/[id]/assign`, `/api/complaints/[id]/status`, `/api/complaints/[id]/feedback`, `/api/assignments/[id]/respond`, `/api/notifications`, `/api/notifications/[id]/read`, `/api/notifications/read-all`, and `/api/admin/members`. Fails closed on `401` (signs out and redirects to login; no silent fallback on API failure). Reads (`complaints`, `departments`, `locations`, detail timeline) use direct Supabase RLS. |
| **Standalone Direct-Supabase** | `EXPO_PUBLIC_API_BASE_URL` is unset/empty | Executes supported onboarding, complaint creation, RPC workflow actions (`onboard_organization`, `accept_organization_invite`, `assign_complaint_technician`, `respond_to_assignment`, `transition_complaint_status`), storage uploads, and notifications directly against Supabase under RLS. AI classification is unavailable in this mode. |

---

## User Workflows

### 1. Admin Workflow
1. Sign up and create an organization workspace (or sign in as an existing Admin).
2. View organization summary metrics (**Org Complaints**, **In Flight**, **Unread Alerts**, **Active Members**) and recent complaints on **Home**.
3. Open **Complaints** to search/filter organization tickets and tap any ticket to assign an active Technician or override ticket status.
4. Open **Members** to inspect the organization's team directory (names, emails, roles, active status, departments).
5. Monitor **Alerts** for ticket and workflow updates.

### 2. Reporter Workflow
1. Sign up, verify email, and join an organization using an Admin-issued invitation token on **Organization Setup**.
2. Open the **Report** tab, enter a title and description, optionally tap **Suggest Category & Priority (AI)**, choose department/location, attach up to 5 photos, and submit.
3. Track ticket status changes and public timeline updates in **My Issues** and **Alerts**.
4. When a repair reaches `awaiting_confirmation` or `resolved`, open the complaint detail screen to select a `1–5` star rating and tap **Confirm & Close** or **Reopen Issue**.

### 3. Technician Workflow
1. Join an organization via invitation token and view assigned work on **Home** and **Tasks**.
2. Filter tasks (`All`, `Pending`, `Accepted` — which includes both `accepted` and `in_progress` assignments) and tap **Accept Task** or **Decline** on pending offers.
3. Open an active complaint detail screen, add a public or internal staff note, attach **Repair Evidence** photos, and advance status via **Start Work**, **Request Verification**, or **Mark Resolved**.

---

## Application Screenshots

*(All screenshots below are sanitized mobile captures from iPhone via Expo Go with personal account names masked.)*

### Reporter Dashboard

Role-adaptive Home screen for Reporters showing personal complaint totals, in-flight tickets, unread alert counts, quick-action shortcuts (`Report New Complaint`, `Browse My Complaints`), and recent submissions.

<p align="center">
  <img src="screenshots/public/reporter-dashboard.png" alt="FixFlow Mobile Reporter Dashboard" width="320" />
</p>

### Admin Dashboard

Organization Administrator Home dashboard displaying workspace-wide KPIs (`Org Complaints`, `In Flight`, `Unread Alerts`, `Active Members`), quick navigation to complaints and the team directory, and recent ticket activity.

<p align="center">
  <img src="screenshots/public/admin-dashboard.png" alt="FixFlow Mobile Admin Dashboard" width="320" />
</p>

### Admin Complaint Management

Complaint cards view across the organization showing ticket codes, categories, departments, facility locations (`Hostel A · Floor 2 · 201`), priority/status badges, and SLA `OVERDUE` indicators.

<p align="center">
  <img src="screenshots/public/admin-complaints.png" alt="FixFlow Mobile Admin Complaint Management" width="320" />
</p>

### Technician Workspace

Technician **Assigned Tasks** queue with `All`, `Pending`, and `Accepted` filters, assignment status badges, linked complaint cards, and quick navigation to update progress or upload repair evidence.

<p align="center">
  <img src="screenshots/public/technician-tasks.png" alt="FixFlow Mobile Technician Assigned Tasks Workspace" width="320" />
</p>

### Complaint Details

Detailed complaint view (`FF-0004`) showing ticket metadata, department SLA target, location details, assignment state, `AI Triage Summary`, and role-scoped `Admin Dispatch & Status` controls.

<p align="center">
  <img src="screenshots/public/complaint-details.png" alt="FixFlow Mobile Complaint Details Screen" width="320" />
</p>

### Complaint List & Filters

Searchable complaint directory with keyword search (`FF-0001` or title), status filter chips (`All`, `Open`, `Assigned`, `In Progress`, `Verify`, `Resolved`, `Closed`, `Reopened`), and priority filters (`Low`, `Medium`, `High`, `Urgent`).

<p align="center">
  <img src="screenshots/public/complaint-list.png" alt="FixFlow Mobile Complaint List and Filters" width="320" />
</p>

### Sign In

Email and password authentication screen backed by Supabase Auth with `AsyncStorage` session persistence, password recovery navigation, and new-account signup access.

<p align="center">
  <img src="screenshots/public/sign-in.png" alt="FixFlow Mobile Sign In Screen" width="320" />
</p>

---

## Installation & Local Setup

### Prerequisites
- **Node.js** (LTS) and **npm**
- **Expo Go** installed on a physical iOS or Android device *(or Android Studio / Xcode if building a custom native client)*
- A configured Supabase project with FixFlow schema/RLS (and optionally a running or deployed FixFlow Web backend for Web API / AI triage mode)

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/kalpparekh-dev/fixflow-mobile.git
   cd fixflow-mobile
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env.local` and add your public Supabase URL, publishable key, and optional API base URL:
   ```bash
   cp .env.example .env.local
   ```

4. **Start the Expo development server**
   ```bash
   npx expo start -c
   ```
   *(Pass `-c` whenever `.env.local` changes so Metro rebundles `EXPO_PUBLIC_*` values.)*

5. **Open in Expo Go**
   - Scan the terminal QR code using the iPhone Camera (opens in **Expo Go**) or the **Expo Go** Android app.
   - **Choosing `EXPO_PUBLIC_API_BASE_URL`:**
     - **Physical phone + deployed backend:** use your `https://` backend origin (e.g., `https://your-fixflow-backend.example`).
     - **Physical phone + local dev server:** use your host machine's LAN IPv4 address (`http://<LAN-IP>:<PORT>`) with the Next.js server bound to `0.0.0.0`.
     - **Android Emulator + local dev server:** use the emulator host loopback (`http://10.0.2.2:<PORT>`).
     - **No web server:** leave `EXPO_PUBLIC_API_BASE_URL=` empty for **Standalone Direct-Supabase** mode.

---

## Environment Variables

Defined in [`.env.example`](.env.example):

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `EXPO_PUBLIC_SUPABASE_URL` | Yes | Public Supabase project URL used for Auth, RLS queries, RPCs, and Storage. |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Public Supabase publishable (anon) key (`EXPO_PUBLIC_SUPABASE_ANON_KEY` is also accepted as fallback). |
| `EXPO_PUBLIC_API_BASE_URL` | Optional | Base origin of the FixFlow Next.js backend. Enables Bearer-authenticated Web API calls and AI classification (`/api/ai/classify`). Accepts `https://` origins as well as local development HTTP origins (`10.0.2.2`, `192.168.x.x`, or local loopback hosts) as validated in [`src/lib/api-client.ts`](src/lib/api-client.ts). |

> **Security Note:** Never add `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, or `CRON_SECRET` to any mobile `.env*` file or commit `.env.local`.

---

## Project Structure

```text
fixflow-mobile/
├── .env.example                           # Environment variable template (public keys only)
├── app.json                               # Expo config (FixFlow name, scheme, plugins, typedRoutes)
├── eslint.config.js                       # Flat ESLint config using eslint-config-expo
├── package.json                           # Dependencies and npm scripts
├── tsconfig.json                          # Strict TypeScript config with @/* path aliases
├── docs/
│   └── MILESTONE-4B-3-TESTING-GUIDE.md    # End-to-end manual QA & testing checklist
├── assets/                                # App icons, splash assets, and template icons
├── scripts/
│   └── reset-project.js                   # Expo starter reset utility
└── src/
    ├── app/
    │   ├── _layout.tsx                    # Root layout, theme, AuthProvider, AuthNavigationGate
    │   ├── onboarding.tsx                 # Invite acceptance, org creation, deactivated state
    │   ├── (auth)/                        # login, signup, forgot-password, reset-password, verify-email
    │   └── (app)/
    │       ├── _layout.tsx                # Authenticated stack guard
    │       ├── complaints/[id].tsx        # Complaint detail, dispatch, tech workflow, feedback, photos
    │       └── (tabs)/                    # Role-gated bottom tabs
    │           ├── _layout.tsx            # Tab bar configuration per role
    │           ├── index.tsx              # Role-adaptive Home dashboard
    │           ├── report.tsx             # Reporter complaint form + AI triage + photo picker
    │           ├── complaints.tsx         # Searchable & filterable complaints list
    │           ├── tasks.tsx              # Technician assignment queue
    │           ├── members.tsx            # Read-only Admin team directory
    │           ├── notifications.tsx      # In-app Alerts inbox
    │           └── profile.tsx            # Account, workspace info, API bridge mode, Sign Out
    ├── components/
    │   ├── complaints/complaint-card.tsx  # Complaint summary card component
    │   └── ui/                            # Shared FixFlow UI primitives & SafeArea ScreenContainer
    ├── constants/theme.ts                 # Light Ivory & Sage palette, spacing, status/priority badges
    ├── lib/
    │   ├── api-client.ts                  # Bearer-authenticated Web API client & URL validation
    │   ├── fixflow-service.ts             # Hybrid Web API + Supabase RLS/RPC service layer
    │   ├── supabase.ts                    # AsyncStorage-backed Supabase client singleton
    │   └── validation.ts                  # Category/priority constants, limits, MIME & error helpers
    ├── providers/auth-provider.tsx        # Session hydration, deep-link handling, profile & org state
    └── types/                             # CSS module & generated Supabase database TypeScript types
```

---

## Quality Checks & Testing

### Automated Static Checks
Run all static and compatibility checks from the repository root:

```bash
# 1. TypeScript static type check
npx tsc --noEmit

# 2. ESLint check
npm run lint

# 3. Expo SDK 58 dependency compatibility check
npx expo install --check
```

`npx tsc --noEmit`, `npm run lint`, and `npx expo install --check` all pass with zero errors. There is currently no automated unit or end-to-end test runner (`jest` / `detox`) configured in `package.json`.

### Manual Runtime Verification
- **iOS (Expo Go on iPhone — Verified):** Manually verified end-to-end after the Technician workflow fix:
  1. Reporter creates a complaint.
  2. Admin assigns a Technician.
  3. Technician accepts the task and starts work (`in_progress`).
  4. Technician marks the complaint `Resolved`.
  5. Reporter verifies resolution, submits 5-star feedback, and closes the complaint.
- **Android (Not Verified):** Android runtime testing (Expo Go on Android or Android Emulator) and native Android builds (`npx expo run:android` / EAS builds) remain unverified.

---

## Current Project Limitations

- **Unverified Android Runtime & Native Builds:** Android runtime behavior (Expo Go on Android and Android Emulator) and native Android builds have **not** been tested yet (local Android SDK, `adb`, and emulator tooling were not installed in the development environment).
- **Web-Only / Unimplemented Mobile Features:**
  - **QR Camera Scanning:** Scanning location QR codes (`qr_token`) and QR complaint prefill are web-only (`/qr/[token]`).
  - **Push Notifications & Email Preferences:** Notifications are in-app only; push notifications (`expo-notifications` / FCM) and email notification preferences are not implemented on mobile.
  - **Full Admin Suite:** The mobile **Members** tab is read-only. Creating/revoking invites, changing member roles/departments, configuring departments/locations/QR posters, viewing analytics charts/CSV exports, and viewing audit logs remain web-only.
- **Native Build Configuration:** `app.json` does not yet define `expo.android.package` (required before running `npx expo prebuild`, `npx expo run:android`, or EAS Android builds).
- **Dashboard Aggregation:** When `EXPO_PUBLIC_API_BASE_URL` is configured, [`src/app/(app)/(tabs)/index.tsx`](src/app/(app)/(tabs)/index.tsx) fetches complaints, notifications, and members together via `Promise.all` (so an unreachable API URL prevents the Home metrics from updating) and calculates `In Flight` from the first page of 20 complaints.
- **Visual Theme Parity:** Mobile uses the Ivory & Sage theme in [`src/constants/theme.ts`](src/constants/theme.ts) rather than the Neon Yellow & Cobalt web palette.
- **No Automated Test Suite:** Automated Jest/React Native Testing Library or Detox tests are not configured yet.

---

## Future Improvements

- Add in-app **QR Code Scanner** (`expo-camera`) to resolve location QR tokens and prefill the complaint composer.
- Add **Push Notifications** (`expo-notifications`) and an in-app notification preference screen.
- Expand **Admin Mobile Tools** (invite creation/revocation, member role/department edits, department & location management).
- Isolate Home dashboard data fetches (`Promise.allSettled`) so individual API errors do not hide valid Supabase complaint counts.
- Add `android.package` in `app.json`, configure EAS Build profiles, complete live Android Emulator / physical device E2E testing, and add automated Jest/React Native Testing Library tests.

---

## Author & Repository

- **Author:** Kalp Parekh ([`@kalpparekh-dev`](https://github.com/kalpparekh-dev))
- **Repository:** [https://github.com/kalpparekh-dev/fixflow-mobile](https://github.com/kalpparekh-dev/fixflow-mobile)
- **License:** MIT ([`LICENSE`](LICENSE))
