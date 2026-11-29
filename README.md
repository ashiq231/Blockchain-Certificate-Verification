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
[![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com/)
[![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=white)](https://render.com/)

<br/>

> **DIU CertChain** is a tamper-proof, decentralized academic certificate issuance and verification ecosystem. It empowers students to apply for graduation certificates, allows university authorities to review and issue credentials through an integrated registrar admin panel, and anchors certificate cryptographic fingerprints onto the Ethereum blockchain with decentralized IPFS storage.

[Quick Start](#-quick-start) •
[Architecture](#-system-architecture) •
[Verification & Issuance Flow](#-issuance--verification-workflows) •
[Deployment Guide](#-deployment-guide-vercel--render) •
[Admin Panel](#-admin-panel--credentials) •
[Security](#-security-design)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Issuance & Verification Workflows](#-issuance--verification-workflows)
- [Key Features](#-key-features)
- [Project Structure](#-project-structure)
- [Quick Start](#-quick-start)
  - [Frontend Development (with Integrated Admin)](#1-frontend-development-with-integrated-admin)
  - [Backend & Blockchain Local Setup](#2-backend--blockchain-local-setup)
  - [Docker Setup](#3-docker-setup)
- [Deployment Guide (Vercel & Render)](#-deployment-guide-vercel--render)
- [Admin Panel & Credentials](#-admin-panel--credentials)
- [Smart Contract & Blockchain](#-smart-contract--blockchain)
- [Security Design](#-security-design)

---

## 🌟 Overview

Traditional physical certificates and centralized databases suffer from severe vulnerabilities: document forgery, physical damage, unauthorized database modifications, and slow manual background check procedures.

**DIU CertChain** eliminates credential fraud through a zero-trust multi-tier pipeline:
1. **Cryptographic Fingerprinting:** High-precision client and server-side SHA-256 hash generation directly from official certificate PDFs.
2. **Decentralized Storage:** Permanent, tamper-evident PDF preservation anchored on the InterPlanetary File System (IPFS) via Pinata.
3. **On-Chain Attestation:** Immutable registration of certificate status (`VALID`, `REVOKED`, `SUPERSEDED`), SHA-256 fingerprint, student metadata hash, issuance timestamp, and IPFS CID on an Ethereum smart contract.
4. **Unified Client Experience:** A single Vite + React web application serving the Public Portal, Student Dashboard, and Registrar Admin Panel (`/superadmin`).

---

## 🏛 System Architecture

The overall system architecture combines client interfaces, secure gateway services, distributed ledgers, and database storage:

```mermaid
flowchart TD
    subgraph Client ["Client Layer (Frontend on Vercel)"]
        direction TB
        PUB["Public Portal & Verifier<br/>/ & /verify"]
        STU["Student Dashboard<br/>/dashboard"]
        ADM["Registrar Admin Panel<br/>/superadmin"]
    end

    subgraph Gateway ["Backend Gateway (Express on Render)"]
        direction TB
        API["REST API Router"]
        AUTH["Auth & RBAC Middleware"]
        PDF["PDF-Lib Engine with Guilloche"]
        HASH["Cryptographic SHA-256 Hasher"]
        SIGNER["Ethereum Transaction Signer"]
    end

    subgraph Ledger ["Distributed Ledger & Storage"]
        direction TB
        ETH["Ethereum Blockchain<br/>Smart Contract"]
        IPFS["IPFS via Pinata<br/>Decentralized PDF Storage"]
        DB[("Supabase PostgreSQL<br/>Metadata & Audit Logs")]
    end

    PUB -->|"Verify Certificate (ID, Hash, or QR)"| ETH
    PUB -->|"Public Verification API"| API
    STU -->|"Apply for Certificate / Correction"| API
    ADM -->|"Review, Approve, Revoke, Reconcile"| API

    API --> AUTH
    AUTH -->|"Validate Session & Role"| DB
    API --> PDF
    PDF --> HASH
    HASH -->|"Upload Immutable Document"| IPFS
    HASH --> SIGNER
    SIGNER -->|"Anchor Issue / Revoke Transaction"| ETH
    API -->|"Persist Status & Audit Log"| DB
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
    Admin->>Front: Review & Click Approve
    Front->>Back: POST /api/admin/requests/:id/approve
    Back->>Back: Generate PDF with Security Guilloche
    Back->>Back: Calculate SHA-256 Hash of PDF
    Back->>IPFS: Pin Certificate PDF
    Back->>Chain: issueCertificate(certId, studentHash, docHash, ipfsCid)
    Chain-->>Back: Transaction Confirmed (TxHash)
    Back->>DB: Update Request APPROVED & Save Certificate
    Back-->>Front: Success with Certificate ID & TxHash
```

### 2. Instant Public Verification Flow
```mermaid
sequenceDiagram
    autonumber
    actor Verifier as Employer / Verifier
    participant Front as Verification Page (/verify)
    participant Chain as Ethereum Blockchain
    participant Back as Backend Gateway
    participant IPFS as IPFS Gateway

    alt Verify by Certificate ID
        Verifier->>Front: Enter Certificate ID (e.g., DIU-000001)
        Front->>Chain: getCertificate(certId)
        Chain-->>Front: Status, SHA-256 Hash, Issue Date, IPFS CID
    else Verify by PDF Upload
        Verifier->>Front: Upload Certificate PDF
        Front->>Front: Client-side SHA-256 Hash Calculation
        Front->>Chain: verifyByHash(docHash)
        Chain-->>Front: Verification Result & Metadata
    end

    opt Preview Official Document
        Front->>IPFS: Fetch PDF via IPFS CID
        IPFS-->>Front: Render Tamper-Proof Certificate
    end
```

---

## ✨ Key Features

| Area | Features & Functionalities |
|---|---|
| **Public Portal** | Modern responsive DIU portal, interactive certificate search, dynamic theme (Light/Dark), FAQ, and security explanations. |
| **Verification Engine** | Instant verification via **Certificate ID**, **QR Code Scanner**, or **PDF drag-and-drop** (browser-based SHA-256 calculation matches blockchain record without sending the document over the wire). |
| **Student Dashboard** | Certificate Application (`New`), Information Correction (`Modify`), Real-time application status tracker, secure PDF download, and activity notifications. |
| **Integrated Admin Panel (`/superadmin`)** | Directly integrated into the frontend bundle; isolated authentication storage; before/after diff for correction requests; one-click approval with automated on-chain issuance; certificate visibility toggle; and cryptographic revocation. |
| **Authorized Issuers** | Multi-admin governance; ability to add or remove authorized Ethereum wallet addresses directly on the smart contract. |
| **Audit Trail** | Comprehensive chronological logging of all events (applications, approvals, rejections, visibility changes, revocations) with IP address and metadata tracking. |
| **Smart Contract** | EVM-compatible Solidity 0.8.24 contract with ReentrancyGuard, OpenZeppelin Ownable roles, multi-version certificate lineage, and gas-efficient storage. |

---

## 📂 Project Structure

```text
Blockchain-Certificate-Verification/
├── frontend/                     # Unified Vite + React Application (Vercel Ready)
│   ├── src/
│   │   ├── admin/                # Integrated Registrar Admin Panel
│   │   │   ├── lib/              # adminSupabase (isolated session), adminApi, AdminAuth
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
├── backend/                      # Node.js Express Secure REST API
│   ├── src/
│   │   ├── blockchain/           # ABI & Smart Contract Artifacts
│   │   ├── lib/                  # Chain provider, IPFS client, PDF generation
│   │   ├── middleware/           # Auth, RBAC, Rate Limiting, Validation
│   │   ├── routes/               # Public, Student & Admin Endpoints
│   │   ├── services/             # Issuance pipeline, department lookup, audit logs
│   │   └── server.js             # Express server entry point
│   ├── blockchain/               # Hardhat workspace, Solidity contract & automated test suite
│   ├── database/                 # PostgreSQL schema & Supabase RLS policies
│   └── scripts/                  # Admin creation & utility scripts
├── admin-panel/                  # Standalone legacy admin panel workspace
├── docker-compose.yml            # Multi-container production deployment setup
├── package.json                  # Root workspace orchestration
└── README.md                     # Project documentation
```

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (v20 or higher)
- [Git](https://git-scm.com/)
- Supabase Account & Project
- Pinata IPFS Account & API Keys
- *(Optional)* Hardhat or Ethereum Sepolia Testnet RPC

---

### 1. Frontend Development (with Integrated Admin)

The frontend contains **both** the student portal and the registrar admin panel.

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Open in your browser:
- **Public & Student Portal:** [http://localhost:5173](http://localhost:5173)
- **Registrar Admin Panel:** [http://localhost:5173/superadmin](http://localhost:5173/superadmin) (or `/admin`)

---

### 2. Backend & Blockchain Local Setup

In a separate terminal:

```bash
# Terminal A: Local Ethereum Node
cd backend/blockchain
npm install
npx hardhat node

# Terminal B: Deploy Smart Contract
cd backend/blockchain
npx hardhat run scripts/export-artifact.js --network localhost

# Terminal C: Run Backend API
cd backend
npm install
npm run dev
```

Backend API will be running at [http://localhost:4000](http://localhost:4000).

---

### 3. Docker Setup

To run the complete system in isolated Docker containers:

```bash
# Build and run containers
docker compose up -d --build

# Create initial administrator account
docker compose exec backend node scripts/create-admin.js admin@diu.edu.bd "YourStrongPassword123!" "Registrar Office"
```

Access services:
- **Web Portal:** [http://localhost:8080](http://localhost:8080)
- **Admin Panel:** [http://localhost:8080/superadmin](http://localhost:8080/superadmin)

---

## 🌐 Deployment Guide (Vercel & Render)

### Frontend Deployment on Vercel
1. Push your repository to GitHub.
2. In [Vercel Dashboard](https://vercel.com/), click **"Add New Project"** and import `Blockchain-Certificate-Verification`.
3. Set **Root Directory** to `frontend`.
4. Configure **Environment Variables** in Vercel:
   - `VITE_SUPABASE_URL`: Your Supabase Project URL (`https://xyz.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY`: Your Supabase Anonymous Public Key
   - `VITE_API_URL`: Your backend API URL (e.g., `https://your-backend.onrender.com/api` or `/api`)
   - `VITE_SITE_URL`: Your frontend Vercel domain (`https://your-app.vercel.app`)
5. Click **Deploy**. Vercel will build the SPA and route all requests (including `/superadmin/*` and public routes) automatically.

### Backend Deployment on Render
1. Create a new **Web Service** on [Render](https://render.com/).
2. Select your repository, and set **Root Directory** to `backend`.
3. Set **Build Command** to `npm install` and **Start Command** to `npm start`.
4. Configure required Environment Variables:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `PINATA_JWT`, `PINATA_GATEWAY`
   - `CHAIN_RPC_URL`, `CHAIN_CONTRACT_ADDRESS`, `CHAIN_ISSUER_PRIVATE_KEY`
   - `CORS_ORIGINS`: `https://your-app.vercel.app`

---

## 🔐 Admin Panel & Credentials

### Creating an Administrator Account
Run the following script to create or promote an admin:

```bash
cd backend
node scripts/create-admin.js admin@diu.edu.bd "StrongPassword123!" "Registrar Office"
```

> **Security Note:** The admin session is completely isolated from student sessions via a segregated browser local storage key (`diu-certchain-admin`).

---

## ⛓️ Smart Contract & Blockchain

- **Contract:** `CertificateVerification.sol`
- **Compiler:** Solidity `0.8.24` (with EVM optimization)
- **Supported Networks:** Local Hardhat (Chain ID: `31337`), Ethereum Sepolia Testnet (Chain ID: `11155111`), Ethereum Mainnet
- **Gas Metrics:**
  - Deployment: `~1,300,000 gas`
  - Issue Certificate: `~232,000 gas`
  - Revoke Certificate: `~77,000 gas`

### Run Smart Contract Tests
```bash
cd backend/blockchain
npx hardhat test
```
All 18 unit tests verify role-based access control, cryptographic hash validation, revocation mechanics, and multi-version lineage updates.

---

## 🛡️ Security Design

- **Row Level Security (RLS):** Supabase PostgreSQL blocks direct browser access. All database modifications flow strictly through backend role verification.
- **Client-Side Storage Isolation:** Admin authentication tokens are partitioned from student tokens, allowing simultaneous testing and administration on the same machine without cookie/session poisoning.
- **Non-Custodial Smart Contract Keys:** Private keys are kept exclusively in backend environment secrets; no wallet signature pop-ups are required from students.
- **Content Security Policy (CSP) & CORS:** Pre-configured HTTP security headers and strict CORS whitelisting safeguard the application against XSS, clickjacking, and unauthorized cross-origin requests.

---

<div align="center">
  <b>Developed for Daffodil International University (DIU)</b><br/>
  Empowering academic integrity through blockchain decentralization.
</div>
