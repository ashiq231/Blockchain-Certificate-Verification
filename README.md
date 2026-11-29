<div align="center">

# 🎓 DIU CertChain
### Blockchain-Based Academic Certificate Issuance & Verification System
**Daffodil International University (DIU)**

[![Ethereum](https://img.shields.io/badge/Ethereum-Solidity_0.8.24-3C3C3D?logo=ethereum&logoColor=white)](https://ethereum.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Hardhat](https://img.shields.io/badge/Hardhat-Built-FFF100?logo=ethereum&logoColor=black)](https://hardhat.org/)
[![IPFS Pinata](https://img.shields.io/badge/IPFS-Pinata-E11D48?logo=ipfs&logoColor=white)](https://pinata.cloud/)
[![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<br/>

> **DIU CertChain** is a tamper-proof, decentralized academic certificate management ecosystem. It enables students to apply for graduation certificates, allows university authorities to review and approve records, and anchors certificate fingerprints onto the Ethereum blockchain with decentralized IPFS storage.

[Quick Start](#-quick-start) •
[Architecture](#-system-architecture) •
[Features](#-key-features) •
[Running Guide](#-running-the-project) •
[Admin Setup](#-admin-panel--credentials) •
[Security](#-security-design)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Key Features](#-key-features)
- [Project Structure](#-project-structure)
- [Quick Start](#-quick-start)
  - [এক কমান্ডে অল-ইন-ওয়ান রান (One Command Dev)](#1-এক-কমান্ডে-অল-ইন-ওয়ান-রান-recommended)
  - [Docker সেটআপ (Production Ready)](#2-docker-সেটআপ)
  - [আলাদা টার্মিনালে রান](#3-আলাদা-আলাদা-টার্মিনালে-রান-manual)
- [Admin Panel & Credentials](#-admin-panel--credentials)
- [Smart Contract & Blockchain](#-smart-contract--blockchain)
- [Security Design](#-security-design)
- [Production Checklist](#-production-checklist)

---

## 🌟 Overview

Traditional paper certificates and centralized database records are vulnerable to document fraud, physical damage, and unauthorized alterations. 

**DIU CertChain** solves this by creating a three-layer verification pipeline:
1. **Cryptographic Fingerprinting:** SHA-256 hash generation directly from student certificate PDFs.
2. **Decentralized Storage:** Permanent, immutable PDF hosting on IPFS via Pinata.
3. **On-Chain Attestation:** Recording certificate status, SHA-256 fingerprint, issue date, and IPFS CID on an Ethereum smart contract.

---

## 🏛 System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Layer"]
        S[Student Portal / Web<br/>:5173]
        A[Admin Panel / SuperAdmin<br/>:5174]
        V[Public Verifier<br/>/verify]
    end

    subgraph Server ["Backend API & Services (:4000)"]
        API[Express Gateway API]
        AUTH[Auth & RBAC Middleware]
        PDF[PDF-Lib Engine]
        CRYPT[SHA-256 Hasher]
    end

    subgraph Data ["Storage & Distributed Ledger"]
        SB[(Supabase Postgres)]
        IPFS[(IPFS / Pinata)]
        ETH[[Ethereum Blockchain<br/>Hardhat / Sepolia]]
    end

    S -->|1. Submit Application / Issue| API
    A -->|2. Review & Approve| API
    API --> AUTH
    API -->|Generate Document| PDF
    PDF -->|Calculate Hash| CRYPT
    CRYPT -->|Upload PDF| IPFS
    CRYPT -->|Anchor Hash & CID| ETH
    API -->|Save Metadata| SB
    V -->|Query ID / QR / PDF Hash| ETH
```

---

## ✨ Key Features

| Area | Features & Functionalities |
|---|---|
| **Public Portal** | DIU branding, instant verification search box, service highlights, student login/register portal. |
| **Verification Engine** | Verify via **Certificate ID**, **QR Code Scanner**, or **PDF file upload** (real-time client-side SHA-256 hash calculation against on-chain records). |
| **Student Dashboard** | Certificate Application (`New`), Information Correction (`Modify`), Certificate PDF download, notifications, and profile management. |
| **Admin Panel (`/superadmin`)** | Isolated administrative environment; review pending applications; side-by-side before/after comparison; approval/rejection workflows; certificate visibility toggle (ON/OFF); and revocation capabilities. |
| **Smart Contract** | EVM-compatible Solidity contract (`CertificateVerification.sol`) with authorized issuer roles, version tracking, and immutable state changes. |
| **IPFS Storage** | Encrypted and distributed document pinning using Pinata IPFS gateways. |

---

## 📂 Project Structure

```text
diu-certchain/
├── frontend/             # React (Vite) Student Portal + Public Site + Nginx Gateway
│   ├── src/pages/        # Home, Verify, Dashboard (Apply, Issue, Certificate)
│   └── nginx/            # Reverse proxy, security headers & rate limiting
├── backend/              # Node.js Express Secure REST API
│   ├── src/
│   │   ├── blockchain/   # ABI & Contract Artifacts
│   │   ├── lib/          # Chain provider, IPFS client, PDF generation
│   │   ├── routes/       # Public, Student & SuperAdmin endpoints
│   │   └── services/     # Issuance, departments & activity log
│   ├── blockchain/       # Hardhat workspace, Solidity contract & 18 automated tests
│   ├── database/         # schema.sql for Supabase RLS
│   └── scripts/          # Admin creation & utility scripts
├── admin-panel/          # React (Vite) Registrar Dashboard (served at /superadmin)
│   └── src/pages/        # Dashboard, Requests (New/Modify), Resolution
├── start.bat             # Windows 1-Click Launch Script
├── package.json          # Root Concurrently configuration
└── docker-compose.yml    # Full stack isolated container architecture
```

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (v20 or higher recommended)
- [Git](https://git-scm.com/)
- Supabase project credentials (URL & Service-Role Key)
- *(Optional)* [Docker Desktop](https://www.docker.com/)

---

### 1. এক কমান্ডে অল-ইন-ওয়ান রান (Recommended)

কোনো আলাদা আলাদা টার্মিনাল খোলার প্রয়োজন নেই। প্রজেক্টের রুট ডিরেক্টরিতে টার্মিনাল খুলে রান করুন:

```bash
# সব ডিপেন্ডেন্সি একসাথে ইনস্টল করতে (শুধুমাত্র প্রথমবার):
npm run install:all

# এক কমান্ডে Blockchain, Backend, Frontend এবং Admin Panel চালু করতে:
npm run dev
```

> **উইন্ডোজ ইউজারদের জন্য:** আপনি চাইলে সরাসরি [`start.bat`](start.bat) ফাইলে ডাবল-ক্লিক করেও পুরো সিস্টেম এক ক্লিকে চালু করতে পারেন।

#### 🌐 সার্ভিসের লিঙ্ক ও পোর্টসমূহ:

| সার্ভিস | লোকাল URL | কাজ |
|---|---|---|
| **Student & Public Portal** | [http://localhost:5173](http://localhost:5173) | পাবলিক ভেরিফিকেশন এবং স্টুডেন্ট ড্যাশবোর্ড |
| **Admin Panel** | [http://localhost:5174/superadmin/](http://localhost:5174/superadmin/) | রেজিস্ট্রারের জন্য অ্যাডমিন প্যানেল |
| **Backend REST API** | [http://localhost:4000](http://localhost:4000) | ব্যাকএন্ড এপিআই সার্ভার |
| **Local Blockchain** | [http://127.0.0.1:8545](http://127.0.0.1:8545) | Hardhat Ethereum JSON-RPC নোড |

---

### 2. Docker সেটআপ

কম্পিউটারে Docker Desktop চালু রেখে চালান:

```bash
# কন্টেইনার বিল্ড ও ব্যাকগ্রাউন্ডে চালু
docker compose up -d --build

# অ্যাডমিন তৈরি (একবারই করতে হবে - নিজস্ব শক্তিশালী পাসওয়ার্ড দিন)
docker compose exec backend node scripts/create-admin.js admin@diu.edu.bd "<YOUR_STRONG_PASSWORD>" "Registrar Office"
```

ওয়েবসাইট খুলুন: [http://localhost:8080](http://localhost:8080)  
অ্যাডমিন প্যানেল: [http://localhost:8080/superadmin](http://localhost:8080/superadmin)

---

### 3. আলাদা আলাদা টার্মিনালে রান (Manual)

যদি আপনি প্রতিটি কম্পোনেন্ট আলাদা টার্মিনালে ডিবাগ করতে চান:

```bash
# Terminal 1: Local Blockchain
cd backend/blockchain && npx hardhat node

# Terminal 2: Backend API
cd backend && npm run dev

# Terminal 3: Frontend Portal
cd frontend && npm run dev

# Terminal 4: Admin Panel
cd admin-panel && npm run dev
```

---

## 🔐 Admin Panel & Credentials

### অ্যাডমিন অ্যাকাউন্ট তৈরি:
সিস্টেমে কোনো ডিফল্ট পাসওয়ার্ড বা প্রি-সেট অ্যাডমিন রাখা হয় না। প্রাথমিক অ্যাডমিন অ্যাকাউন্ট তৈরি করতে নিচের স্ক্রিপ্টটি চালান:

```bash
# Docker ব্যবহার করলে:
docker compose exec backend node scripts/create-admin.js admin@diu.edu.bd "<আপনার_শক্তিশালী_পাসওয়ার্ড>" "Registrar Office"

# অথবা Manual/Local সেটআপে:
cd backend
node scripts/create-admin.js admin@diu.edu.bd "<আপনার_শক্তিশালী_পাসওয়ার্ড>" "Registrar Office"
```
> *নোট: পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে এবং তাতে বড় হাতের অক্ষর, ছোট হাতের অক্ষর এবং সংখ্যা থাকতে হবে।*


---

## ⛓️ Smart Contract & Blockchain

- **Network:** Local EVM (Hardhat/Anvil) Chain ID: `31337`
- **Testnet Support:** Ethereum Sepolia (Chain ID: `11155111`)
- **Gas Usage Metrics:**
  - Contract Deployment: `~1.30M gas`
  - Issue Certificate: `~232k gas`
  - Revoke Certificate: `~77k gas`

### স্মার্ট কন্ট্রাক্ট টেস্ট রান করতে:
```bash
cd backend/blockchain
npx hardhat test
```
*(18 passing tests verifying multi-version updates, authorization, and cryptographic hash integrity)*

---

## 🛡️ Security Design

- **Row Level Security (RLS):** Supabase ডাটাবেজ সরাসরি ব্রাউজার থেকে রিড/রাইট করা ব্লকড। শুধুমাত্র সিকিউর ব্যাকএন্ড সার্ভিস কী দিয়ে ডাটা অ্যাক্সেস হয়।
- **Non-Custodial Keys:** ব্রাউজারে বা ক্লায়েন্টে কোনো প্রাইভেট কী স্টোর করা হয় না। ট্রানজ্যাকশনগুলো ব্যাকএন্ডের সিকিউর ভল্ট/কী দিয়ে সাইন হয়।
- **Hardened HTTP Headers:** Helmet.js ইন্টিগ্রেশন, স্ট্রিক্ট Content Security Policy (CSP), CORS Origin allowlist এবং HPP প্রোটেকশন।
- **Rate Limiting:** DoS এবং ব্রুট-ফোর্স প্রতিরোধে Public Verification ও Admin রুটে আলাদা রেট লিমিটিং পলিসি।

---

## ✅ Production Checklist

- [ ] `VITE_SITE_URL`, `PUBLIC_SITE_URL`, এবং `CORS_ORIGINS`-এ আসল প্রোডাকশন ডোমেন সেট করা।
- [ ] `backend/.env`-এ আসল Sepolia বা মেইননেট RPC ও ডেপ্লয়ার প্রাইভেট কী যুক্ত করা।
- [ ] Supabase Service Role Key এবং Pinata JWT সিক্রেট রোটেট করা।
- [x] `admin-access.conf`-এ বিশ্ববিদ্যালয় নেটওয়ার্ক ও অভ্যন্তরীণ সাবনেটের জন্য IP Restriction কনফিগার করা।
- [ ] অফিসিয়াল DIU লোগো অ্যাসেট যুক্ত করা (`frontend/public/diu-logo.png` এবং `backend/assets/university-logo.png`)।

---
