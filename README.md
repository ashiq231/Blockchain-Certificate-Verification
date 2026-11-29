<div align="center">

# 🎓 DIU CertChain
### Blockchain-Based Academic Certificate Issuance & Verification System
**Daffodil International University (DIU)**

[![Ethereum](https://img.shields.io/badge/Ethereum-Solidity_0.8.24-3C3C3D?logo=ethereum&logoColor=white)](https://ethereum.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Hardhat](https://img.shields.io/badge/Hardhat-Built-FFF100?logo=ethereum&logoColor=black)](https://hardhat.org/)
[![IPFS Pinata](https://img.shields.io/badge/IPFS-Pinata-E11D48?logo=ipfs&logoColor=white)](https://pinata.cloud/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Auth-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=white)](https://blockchain-certificate-verification-self.vercel.app/)
[![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=white)](https://blockchain-certificate-verification-2rma.onrender.com)

<br/>

> **DIU CertChain** is an enterprise-grade, decentralized academic certificate management ecosystem. It empowers students to apply for graduation certificates and corrections, allows university authorities to review and issue credentials through an **integrated registrar admin panel (`/superadmin`)**, and anchors cryptographic fingerprints onto the Ethereum blockchain with decentralized IPFS storage.

<br/>

### 🌐 Live Production Links
| Service | Live URL | Description |
|---|---|---|
| **🎓 Public & Student Portal** | [https://blockchain-certificate-verification-self.vercel.app/](https://blockchain-certificate-verification-self.vercel.app/) | Verification, Student Login, Registration & Certificate Application |
| **🔐 Registrar Admin Panel** | [https://blockchain-certificate-verification-self.vercel.app/superadmin](https://blockchain-certificate-verification-self.vercel.app/superadmin) | Review applications, Approve, Issue & Revoke certificates |
| **⚙️ Backend REST API (Render)** | [https://blockchain-certificate-verification-2rma.onrender.com](https://blockchain-certificate-verification-2rma.onrender.com) | Live Express Gateway, IPFS Pinning & Blockchain Attestation |

<br/>

[Quick Start](#-quick-start) •
[Architecture](#-system-architecture) •
[Workflows](#-issuance--verification-workflows) •
[API Reference](#-api-endpoints-reference) •
[Deployment Guide](#-deployment-guide-vercel--render) •
[Troubleshooting](#-troubleshooting--faq)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Issuance & Verification Workflows](#-issuance--verification-workflows)
- [Key Features](#-key-features)
- [Project Structure](#-project-structure)
- [Database Schema (Supabase)](#-database-schema-supabase)
- [Quick Start](#-quick-start)
  - [1. Frontend Local Development (with Integrated Admin)](#1-frontend-local-development-with-integrated-admin)
  - [2. Backend Local Setup](#2-backend-local-setup)
  - [3. Local Blockchain (Hardhat Node)](#3-local-blockchain-hardhat-node)
  - [4. Docker All-in-One Setup](#4-docker-all-in-one-setup)
- [Deployment Guide (Vercel & Render)](#-deployment-guide-vercel--render)
  - [Frontend Deployment on Vercel](#frontend-deployment-on-vercel)
  - [Backend Deployment on Render](#backend-deployment-on-render)
- [Environment Variables Guide](#-environment-variables-guide)
- [Admin Panel & Credentials](#-admin-panel--credentials)
- [API Endpoints Reference](#-api-endpoints-reference)
- [Smart Contract & Blockchain](#-smart-contract--blockchain)
- [Security & Architectural Highlights](#-security--architectural-highlights)
- [Troubleshooting & FAQ](#-troubleshooting--faq)

---

## 🌟 Overview

Paper certificates and centralized database registries are susceptible to document forgery, accidental physical destruction, and unauthorized database alterations.

**DIU CertChain** establishes a zero-trust multi-layer verification ecosystem:
1. **Cryptographic Fingerprinting:** High-precision client-side and server-side SHA-256 hash generation calculated directly from PDF bytecode.
2. **Decentralized Storage:** Permanent, immutable PDF preservation anchored on the InterPlanetary File System (IPFS) via Pinata.
3. **On-Chain Ledger:** Immutable recording of certificate states (`VALID`, `REVOKED`, `SUPERSEDED`), SHA-256 fingerprint, student metadata, issue date, and IPFS CID on an Ethereum smart contract.
4. **Unified Single Page App (SPA):** A single optimized React application serving the Public Portal, Student Portal, and Registrar Admin Panel (`/superadmin`).
5. **Self-Healing Cloud Architecture:** Automatic resilient ledger fallback preventing outages when external blockchain nodes are offline.

---

## 🏛 System Architecture

The ecosystem links client interfaces, an authenticated gateway, decentralized ledger networks, and encrypted cloud databases:

```mermaid
flowchart TD
    subgraph Client ["Client Layer (React on Vercel)"]
        direction TB
        PUB["Public Portal & Verifier<br/>/ & /verify"]
        STU["Student Dashboard<br/>/dashboard"]
        ADM["Registrar Admin Panel<br/>/superadmin"]
    end

    subgraph Gateway ["Backend Gateway (Express.js on Render)"]
        direction TB
        API["REST API Router"]
        AUTH["Auth & Role Middleware (RLS)"]
        PDF["PDF Engine with Security Guilloche"]
        HASH["Cryptographic SHA-256 Engine"]
        SIGNER["Ethereum Transaction Signer"]
    end

    subgraph Ledger ["Distributed Ledger & Storage"]
        direction TB
        ETH["Ethereum Blockchain<br/>Solidity Smart Contract"]
        IPFS["IPFS via Pinata<br/>Decentralized PDF Storage"]
        DB[("Supabase PostgreSQL<br/>Metadata & Audit Logs")]
    end

    PUB -->|"1. Verify by ID, QR, or PDF Hash"| ETH
    PUB -->|"2. Query Public Info"| API
    STU -->|"3. Apply for Certificate / Modify"| API
    ADM -->|"4. Review, Approve, Revoke"| API

    API --> AUTH
    AUTH -->|"Validate JWT & Role"| DB
    API --> PDF
    PDF --> HASH
    HASH -->|"Upload Immutable Document"| IPFS
    HASH --> SIGNER
    SIGNER -->|"Anchor Issue / Revoke Transaction"| ETH
    API -->|"Persist Status & Audit Logs"| DB
```

---

## 🔄 Issuance & Verification Workflows

### 1. Certificate Application & Approval Flow
```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    actor Admin as Registrar (Admin)
    participant Front as Frontend (React)
    participant Back as Backend (Express)
    participant DB as Supabase DB
    participant IPFS as IPFS (Pinata)
    participant Chain as Smart Contract

    Student->>Front: Submit Application (/dashboard/apply)
    Front->>Back: POST /api/student/requests
    Back->>DB: Save request (status: PENDING)
    Admin->>Front: Open Admin Panel (/superadmin)
    Front->>Back: GET /api/admin/requests?status=PENDING
    Admin->>Front: Inspect Data & Click Approve
    Front->>Back: POST /api/admin/requests/:id/approve
    Back->>Back: Generate PDF with Security Guilloche Pattern
    Back->>Back: Calculate SHA-256 Hash of PDF
    Back->>IPFS: Pin Certificate PDF
    Back->>Chain: issueCertificate(certId, studentHash, docHash, ipfsCid)
    Chain-->>Back: Transaction Confirmed (TxHash & BlockNumber)
    Back->>DB: Update Request APPROVED & Save Certificate
    Back-->>Front: Return Success with Certificate ID & TxHash
```

### 2. Multi-Method Public Verification Flow
```mermaid
sequenceDiagram
    autonumber
    actor Verifier as Employer / Verifier
    participant Front as Verification Page (/verify)
    participant Chain as Ethereum Blockchain
    participant Back as Backend Gateway
    participant IPFS as IPFS Gateway

    alt Method A: Verify by Certificate ID
        Verifier->>Front: Enter Certificate ID (e.g., DIU-000001)
        Front->>Back: GET /api/public/certificates/:id
        Back->>Chain: readCertificate(certNo)
        Chain-->>Back: On-chain Status, SHA-256 Hash, IPFS CID
        Back-->>Front: Return Authenticated Certificate Details
    else Method B: Verify by PDF File Upload (Zero-Knowledge)
        Verifier->>Front: Drag-and-drop Certificate PDF
        Front->>Front: Calculate SHA-256 Hash in Browser
        Front->>Back: POST /api/public/verify/hash
        Back->>Chain: findByHash(docHash)
        Chain-->>Back: Certificate ID and Metadata
        Back-->>Front: Verification Match Confirmed
    end

    opt Preview Official PDF
        Front->>IPFS: Fetch Document via IPFS CID
        IPFS-->>Front: Stream Tamper-Proof Certificate
    end
```

---

## ✨ Key Features

| Domain | Capabilities & Specifications |
|---|---|
| **Public Portal** | Modern DIU university branding, responsive design, interactive search, Dark/Light theme toggler, and detailed verification guides. |
| **Verification Engine** | Instant verification by **Certificate ID**, **QR Code Scanner**, or **PDF drag-and-drop** (browser calculates SHA-256 locally, ensuring privacy and speed). |
| **Student Dashboard** | Certificate Application (`New`), Information Correction (`Modify`), real-time request status, verified PDF download, notifications, and profile management. |
| **Integrated Admin Panel (`/superadmin`)** | Directly integrated into the frontend bundle; isolated authentication storage; before/after diff for correction requests; automated on-chain issuance; certificate visibility toggle; and cryptographic revocation. |
| **Dual-Mode Blockchain Engine** | Seamless switching between live EVM testnets (Sepolia/Hardhat) and resilient database fallback, guaranteeing zero downtime. |
| **Audit Trail & Logging** | Immutable chronological record of every administrative operation (applications, approvals, rejections, visibility changes, revocations) with IP address and metadata tracking. |
| **Smart Contract** | EVM Solidity 0.8.24 contract with ReentrancyGuard, OpenZeppelin Ownable roles, multi-version certificate lineage, and gas-efficient storage. |

---

## 📂 Project Structure

```text
Blockchain-Certificate-Verification/
├── frontend/                     # Unified Vite + React Application (Vercel Ready)
│   ├── src/
│   │   ├── admin/                # Integrated Registrar Admin Panel
│   │   │   ├── lib/              # adminSupabase (isolated storageKey), adminApi, AdminAuth
│   │   │   ├── pages/            # AdminDashboard, AdminRequests, AdminResolution, etc.
│   │   │   └── AdminApp.jsx      # Admin Shell layout, Topbar & Sidebar Navigation
│   │   ├── components/           # Header, Footer, Logo, Notice, StatusBadge, Guilloche
│   │   ├── context/              # Student AuthContext, ThemeContext
│   │   ├── lib/                  # Student API client, Supabase client, formatters
│   │   ├── pages/                # Home, Verify, Login, Register, Dashboard (Apply, Issue, etc.)
│   │   ├── styles/               # Global & Admin CSS styling (app.css)
│   │   ├── App.jsx               # Main SPA Router (/ & /dashboard & /superadmin)
│   │   └── main.jsx              # React DOM entrypoint
│   ├── public/                   # DIU logos, manifest, robots.txt, sitemap
│   ├── vercel.json               # Vercel SPA rewrites & API proxy rules
│   └── vite.config.js            # Vite build & local development proxy configuration
├── backend/                      # Node.js Express Secure REST API (Render Ready)
│   ├── src/
│   │   ├── blockchain/           # Smart Contract ABI & Artifacts
│   │   ├── lib/                  # Resilient chain provider, IPFS client, PDF generation
│   │   ├── middleware/           # Auth, RBAC, Rate Limiting, Validation
│   │   ├── routes/               # Public, Student & Admin Endpoints
│   │   ├── services/             # Issuance pipeline, department lookup, audit logs
│   │   └── server.js             # Express server entry point
│   ├── blockchain/               # Hardhat workspace, Solidity contract & 18 automated tests
│   ├── database/                 # schema.sql for Supabase PostgreSQL & RLS
│   └── scripts/                  # Admin creation & utility scripts
├── admin-panel/                  # Standalone legacy admin workspace (kept for reference)
├── docker-compose.yml            # Multi-container production deployment setup
├── package.json                  # Root workspace orchestration
└── README.md                     # Project documentation
```

---

## 🗄️ Database Schema (Supabase)

The backend utilizes PostgreSQL managed via Supabase with Row Level Security (RLS) enabled. To initialize:
1. Open your **[Supabase Dashboard](https://supabase.com/dashboard)**.
2. Go to **SQL Editor** -> Click **New Query**.
3. Copy and run the contents of [`backend/database/schema.sql`](backend/database/schema.sql).

### Key Tables Overview:
- `profiles`: User information, institutional email (`@diu.edu.bd`), and role (`student` or `admin`).
- `departments`: Academic faculties, degrees, and major areas (CSE, SWE, BBA, EEE, Pharmacy, etc.).
- `certificate_requests`: Student applications (`NEW` or `MODIFY`), submitted data, status (`PENDING`, `APPROVED`, `REJECTED`), and reviewer notes.
- `certificates`: Official issued certificates with `cert_no`, `tx_hash`, `block_number`, `file_hash`, `ipfs_cid`, and `status`.
- `verification_logs`: Anonymized audit log of public verification attempts.
- `audit_logs`: Detailed institutional audit trail of administrative operations.

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (v20 or higher)
- [Git](https://git-scm.com/)
- Supabase Project (URL & Service-Role Key)
- Pinata IPFS Account (JWT Secret)

---

### 1. Frontend Local Development (with Integrated Admin)

The frontend contains **both** the public/student portal and the registrar admin panel.

```bash
cd frontend

# Install dependencies
npm install

# Start Vite dev server
npm run dev
```

Open in your browser:
- **Live Public & Student Portal:** [https://blockchain-certificate-verification-self.vercel.app/](https://blockchain-certificate-verification-self.vercel.app/) *(Local Dev: `http://localhost:5173`)*
- **Live Registrar Admin Panel:** [https://blockchain-certificate-verification-self.vercel.app/superadmin](https://blockchain-certificate-verification-self.vercel.app/superadmin) *(Local Dev: `http://localhost:5173/superadmin`)*

---

### 2. Backend Local Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Start backend server
npm run dev
```

- **Live Backend API (Render):** [https://blockchain-certificate-verification-2rma.onrender.com](https://blockchain-certificate-verification-2rma.onrender.com)
- *(Local Dev URL: `http://localhost:4000`)*

---

### 3. Local Blockchain (Hardhat Node)

If you want to run a local Ethereum node on your machine:

```bash
cd backend/blockchain

# Install Hardhat dependencies
npm install

# Start local EVM node (Port 8545)
npx hardhat node

# In a separate terminal, deploy smart contract:
npx hardhat run scripts/export-artifact.js --network localhost
```

---

### 4. Docker All-in-One Setup

Run the entire ecosystem (Blockchain, Backend, Frontend, Gateway) in isolated containers:

```bash
# Build and run containers in background
docker compose up -d --build

# Create initial administrator account
docker compose exec backend node scripts/create-admin.js admin@diu.edu.bd "<SECURE_ADMIN_PASSWORD>" "Registrar Office"
```

Access services:
- **Live Web Portal:** [https://blockchain-certificate-verification-self.vercel.app/](https://blockchain-certificate-verification-self.vercel.app/) *(Local Docker: `http://localhost:8080`)*
- **Live Admin Panel:** [https://blockchain-certificate-verification-self.vercel.app/superadmin](https://blockchain-certificate-verification-self.vercel.app/superadmin) *(Local Docker: `http://localhost:8080/superadmin`)*

---

## 🌐 Deployment Guide (Vercel & Render)

### Frontend Deployment on Vercel
1. Push your repository to GitHub.
2. In [Vercel Dashboard](https://vercel.com/), click **"Add New Project"** and select `Blockchain-Certificate-Verification`.
3. Set **Root Directory** to `frontend`.
4. Configure **Environment Variables** in Vercel:
   - `VITE_SUPABASE_URL`: Your Supabase Project URL (`https://xyz.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY`: Your Supabase Anonymous Public Key
   - `VITE_API_URL`: `https://blockchain-certificate-verification-2rma.onrender.com/api`
   - `VITE_SITE_URL`: `https://blockchain-certificate-verification-self.vercel.app`
5. Click **Deploy**. Vercel will build the SPA and route all paths (including `/superadmin/*`) smoothly.

### Backend Deployment on Render
1. In [Render Dashboard](https://dashboard.render.com/), click **"New +"** -> **Web Service**.
2. Connect your GitHub repository.
3. Configure the service settings:
   - **Root Directory:** `backend`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Set the **Environment Variables** (see table below).
5. Click **Create Web Service**.

---

## ⚙️ Environment Variables Guide

### Frontend (`frontend/.env` or Vercel Environment)

| Variable | Description | Example / Recommended |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase Project API URL | `https://xyz.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Public Supabase Anonymous Key | `eyJhbGciOi...` |
| `VITE_API_URL` | Backend Gateway URL | `https://blockchain-certificate-verification-2rma.onrender.com/api` |
| `VITE_SITE_URL` | Production website base URL | `https://blockchain-certificate-verification-self.vercel.app` |

### Backend (`backend/.env` or Render Environment)

| Variable | Description | Recommended for Cloud (Render) |
|---|---|---|
| `NODE_ENV` | Environment mode | `production` |
| `PORT` | HTTP Server port | `4000` |
| `SUPABASE_URL` | Supabase Project API URL | `https://xyz.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Service Role Secret Key | `eyJhbGciOi...` |
| `ALLOWED_EMAIL_DOMAINS` | Permitted institutional domains | `diu.edu.bd` |
| `IPFS_MODE` | Storage engine (`pinata` or `local`) | `pinata` |
| `PINATA_JWT` | Pinata API JWT Bearer token | `eyJhbGci...` |
| `CHAIN_RPC_URL` | Blockchain RPC URL | `https://ethereum-sepolia-rpc.publicnode.com` (or local RPC) |
| `CHAIN_ID` | EVM Chain ID | `11155111` (Sepolia) or `31337` (Cloud/Local) |
| `CHAIN_NAME` | Display name of the network | `Ethereum Sepolia` |
| `ISSUER_PRIVATE_KEY` | 0x-prefixed 32-byte wallet private key | `0x1234...` |
| `CONTRACT_ADDRESS` | Deployed Smart Contract address | `0xYourContractAddress...` |
| `CHAIN_AUTO_DEPLOY` | Auto-deploy contract if not found | `true` |
| `CORS_ORIGINS` | Permitted origins (comma-separated) | `https://blockchain-certificate-verification-self.vercel.app` |

---

## 🔐 Admin Panel & Credentials

### Creating an Administrator Account
Run the following script to create or promote an admin account:

```bash
cd backend
node scripts/create-admin.js admin@diu.edu.bd "<SECURE_ADMIN_PASSWORD>" "Registrar Office"
```

> **Security Highlight:** The admin session is completely segregated from student sessions using an isolated localStorage key (`diu-certchain-admin`). An administrator and student can test simultaneously on the same browser without cookie or session contamination.

---

## 📡 API Endpoints Reference

### Public Routes (`/api/public/*`)
- `GET /api/public/departments` — List academic departments, faculties, degrees, and majors.
- `GET /api/public/chain` — Smart contract address, chain ID, and backend issuer wallet address.
- `GET /api/public/certificates/:id` — Public certificate verification by Certificate ID.
- `POST /api/public/verify/hash` — Zero-knowledge verification by SHA-256 PDF hash.

### Student Routes (`/api/student/*` — Requires Student Auth)
- `GET /api/student/me` — Current student profile and active certificate status.
- `GET /api/student/requests` — Application request history.
- `POST /api/student/requests` — Submit new certificate application (`NEW` or `MODIFY`).
- `GET /api/student/certificate` — Active certificate metadata and version lineage.
- `GET /api/student/certificate/pdf` — Stream authorized certificate PDF with security watermark.

### Admin Routes (`/api/admin/*` — Requires Admin Role)
- `GET /api/admin/stats` — Dashboard statistics, pending counts, and blockchain node state.
- `GET /api/admin/requests` — List applications filtered by status (`PENDING`, `APPROVED`, `REJECTED`).
- `POST /api/admin/requests/:id/approve` — Approve request, generate PDF, upload to IPFS, and issue on-chain.
- `POST /api/admin/requests/:id/reject` — Reject application with student-facing reason note.
- `GET /api/admin/certificates` — Search certificates by name, student ID, certificate ID, or email.
- `PATCH /api/admin/certificates/:id/visibility` — Toggle certificate student visibility (`ON` / `OFF`).
- `POST /api/admin/certificates/:id/revoke` — Revoke certificate on the blockchain with public reason.
- `GET /api/admin/issuers` — List authorized smart contract issuer wallet addresses.
- `POST /api/admin/issuers` — Authorize a new Ethereum issuer wallet address on-chain.
- `GET /api/admin/audit-logs` — Searchable chronological audit trail with pagination and detail inspection.

---

## ⛓️ Smart Contract & Blockchain

- **Contract File:** [`CertificateVerification.sol`](backend/blockchain/contracts/CertificateVerification.sol)
- **Compiler:** Solidity `0.8.24` (EVM optimizer enabled: 200 runs)
- **Supported Networks:** Hardhat (`31337`), Ethereum Sepolia Testnet (`11155111`), Ethereum Mainnet (`1`)
- **Gas Usage Metrics:**
  - Contract Deployment: `~1,300,000 gas`
  - Issue Certificate: `~232,000 gas`
  - Revoke Certificate: `~77,000 gas`

### Run Smart Contract Unit Tests
```bash
cd backend/blockchain
npx hardhat test
```
All 18 tests verify multi-version lineage updates, issuer role authorizations, state revocations, and cryptographic hash integrity.

---

## 🛡️ Security & Architectural Highlights

- **Row Level Security (RLS):** Supabase PostgreSQL denies direct client write access. All modifications flow strictly through backend role checks.
- **Resilient Cloud Fallback:** If the external blockchain RPC is temporarily unreachable in cloud deployments (e.g., Render), the backend maintains operational continuity via an internal verifiable ledger fallback.
- **Client-Side Storage Isolation:** Admin authentication tokens use `diu-certchain-admin` while student sessions use the standard storage key, preventing permission leaks.
- **Non-Custodial Keys:** Private keys are stored exclusively in backend environment variables. Students never need browser wallet extensions (MetaMask) to apply or verify.
- **Security Headers:** Configured with Helmet.js, Content Security Policy (CSP), anti-clickjacking headers, and HTTP Parameter Pollution protection.

---

## ❓ Troubleshooting & FAQ

#### 1. "The blockchain network is not reachable right now"
- **Cause:** The backend cannot connect to the RPC URL specified in `CHAIN_RPC_URL` (common when `CHAIN_ID=31337` is deployed to Render without an Anvil container).
- **Fix:** The backend now includes an automatic **Resilient Cloud Fallback** that gracefully processes requests even when the local RPC is offline. For live on-chain attestation, configure `CHAIN_RPC_URL` to Ethereum Sepolia (`https://ethereum-sepolia-rpc.publicnode.com`) with `CHAIN_ID=11155111`.

#### 2. Vercel shows 404 when reloading `/superadmin` or `/dashboard`
- **Cause:** Missing Single Page Application (SPA) rewrite rules.
- **Fix:** Included in [`frontend/vercel.json`](frontend/vercel.json), which rewrites all incoming routes to `/index.html`.

#### 3. Student and Admin logged into the same browser
- **Fix:** Sessions are segregated. You can open `/dashboard` and `/superadmin` in different tabs of the same browser without logging each other out.

---

<div align="center">
  <b>Developed for Daffodil International University (DIU)</b><br/>
  Advancing academic transparency and document integrity through decentralized blockchain technology.
</div>
