# NexaBank — Distributed Interbank Banking Management System

A full-stack banking platform built with React 18, Vite, Firebase v10 (Firestore + Auth), and plain CSS Modules. Supports multi-bank interbank transfers via a shared hub database.

---

## Architecture Overview

### Two-Database Principle

Every bank instance maintains **two simultaneous Firebase connections**:

| Database | Purpose | What it stores |
|---|---|---|
| **Private DB** | NexaBank's isolated data | Customers, balances, KYC, transactions, staff, audit logs |
| **Shared Hub DB** | Interbank message bus | Transfer requests, status updates, bank registry, account index |

> **Hub NEVER stores**: balances, PII, KYC documents, or staff credentials.

### Interbank Transfer Flow

```
Customer initiates transfer
        │
        ▼
[1] Local account debited atomically (runTransaction)
        │
        ▼
[2] Transfer posted to Hub (interbank_transfers/{transferId})
        │
        ▼
[3] Destination bank's onSnapshot listener picks up pending transfer
        │
        ▼
[4] Idempotency check: transferId already in local transactions? → Skip
        │
        ▼
[5] Destination account credited atomically (runTransaction)
        │
        ▼
[6] Hub transfer status updated to 'completed'
```

---

## Project Structure

```
nexabank/
├── src/
│   ├── services/
│   │   ├── firebase.js          # Dual Firebase init (private + hub)
│   │   ├── accountService.js    # All private DB operations
│   │   ├── hubService.js        # Shared hub DB operations
│   │   ├── staffService.js      # Staff auth & management
│   │   ├── customerAuthService.js
│   │   └── emailService.js      # NodeMailer integration
│   ├── hooks/
│   │   └── useInterbankListener.js  # Background onSnapshot listener
│   ├── context/
│   │   └── AuthContext.jsx      # Global auth state
│   ├── components/
│   │   ├── auth/ProtectedRoute.jsx
│   │   └── layout/Layout.jsx    # Sidebar layout
│   ├── pages/
│   │   ├── auth/                # Login, Register
│   │   ├── customer/            # Dashboard, Transfer, Transactions, Loans, Profile
│   │   └── staff/               # Dashboard, Accounts, Requests, Loans, Transfers, Staff Mgmt, Audit, Settings
│   ├── utils/
│   │   ├── currency.js          # Paise ↔ Rupee conversion
│   │   └── ids.js               # ID generators
│   └── styles/
│       └── global.css           # Design system
├── mailer-service/              # Standalone NodeMailer microservice
├── firestore.rules              # Security rules (private + hub)
├── .env.example                 # Environment template
└── package.json
```

---

## Setup & Installation

### 1. Clone & Install

```bash
git clone <repo>
cd nexabank
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Fill in `.env` with:
- Your bank's identity (`VITE_BANK_ID`, `VITE_BANK_NAME`, `VITE_IFSC_CODE`)
- Private Firebase project credentials
- Shared Hub Firebase project credentials
- Hub service account email/password

### 3. Firebase Setup

**Private Firebase Project** (one per bank):
1. Create a Firebase project for NexaBank
2. Enable Firestore and Authentication (Email/Password)
3. Deploy `firestore.rules` (private section)
4. Create the first admin staff user manually in Firebase Auth, then add their record to Firestore `staff/{uid}`:
   ```json
   {
     "uid": "<firebase-auth-uid>",
     "email": "admin@nexabank.com",
     "fullName": "Admin User",
     "role": "admin",
     "bankId": "nexabank",
     "status": "active"
   }
   ```

**Shared Hub Firebase Project** (shared by all banks):
1. Create a single shared Firebase project
2. Enable Firestore and Authentication (Email/Password)
3. Deploy `firestore.rules` (hub section — uncomment)
4. Create a service account user in Hub Auth with the credentials in `VITE_HUB_SERVICE_EMAIL` / `VITE_HUB_SERVICE_PASSWORD`

### 4. Register Bank on Hub

After deploying, log in as admin → **Bank Settings** → click **Register NexaBank on Hub**. This makes your bank discoverable for interbank transfers.

### 5. Run Development Server

```bash
npm run dev
```

---

## Email Notifications (Optional)

Run the standalone mailer microservice:

```bash
cd mailer-service
cp .env.example .env   # Fill in SMTP credentials
npm install
npm start
```

The mailer listens on `http://localhost:3001`. Update `VITE_MAILER_SERVICE_URL` in the main `.env`.

Email notifications are sent for:
- Account **approved** (includes account number)
- Account **on hold** (includes reason)
- Account **rejected** (includes reason)

---

## User Roles

| Role | Capabilities |
|---|---|
| **Customer** | Register, view balance, transfer money, view transactions, apply for loans |
| **Teller** | View all accounts, process internal transfers, view transaction history |
| **Manager** | All Teller capabilities + approve/hold/reject accounts, freeze accounts, verify KYC, review loans |
| **Admin** | All Manager capabilities + add staff, sync bank to hub, view full audit logs |

---

## Engineering Constraints (Implemented)

| Constraint | Implementation |
|---|---|
| **Currency in paise** | All DB values are integers. `rupeesToPaise()` / `paiseToRupees()` / `formatCurrency()` in `currency.js` |
| **Atomic operations** | All balance mutations use Firestore `runTransaction()` |
| **Idempotency** | `transferId` is document ID in transactions collection. Receiving bank checks existence before crediting |
| **No composite indexes** | All `where()` queries use single field. Sorting is done client-side in JS |
| **CSS Modules** | All component styles use `.module.css` files to prevent global collisions |
| **Dual Firebase** | Two separate `initializeApp()` calls with distinct names: `'private'` and `'hub'` |

---

## Deploying Multiple Banks

Each bank deploys its own copy of this app with different environment variables:

```
Bank A: VITE_BANK_ID=nexabank, VITE_BANK_NAME="NexaBank", VITE_IFSC_CODE=NEXA0001234
Bank B: VITE_BANK_ID=alphabank, VITE_BANK_NAME="AlphaBank", VITE_IFSC_CODE=ALPH0005678
```

Both share the same `VITE_HUB_*` credentials and hub service account. Each has its own `VITE_PRIVATE_*` credentials.

---

## Build for Production

```bash
npm run build
npm run preview   # Preview production build locally
```

---

## Tech Stack

- **Frontend**: React 18, React Router v6, Vite
- **Styling**: Plain CSS with CSS Modules (no Tailwind, no MUI)
- **Database**: Firebase Firestore v10 (two instances)
- **Auth**: Firebase Authentication v10 (two instances)
- **Email**: NodeMailer (standalone microservice)
- **Fonts**: Playfair Display (headings) + DM Sans (body) + DM Mono (code)
