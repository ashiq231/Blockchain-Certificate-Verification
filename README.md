# DIU CertChain

Blockchain-based academic certificate issuance and verification for **Daffodil International University**.

Students register with their DIU e-mail and **apply** for a certificate. They can **report an issue** to correct their name, department, major / non-major or CGPA, and they can view and **download** the certificate PDF.
The registrar approves or rejects requests in a separate **admin panel** at `/superadmin`. When a request is approved, the backend:

1. creates the PDF from the certificate template,
2. takes its SHA-256 fingerprint,
3. stores the file on **IPFS (Pinata)**,
4. registers it on an **Ethereum smart contract**.

Anyone can then verify the certificate by its ID, by its QR code, or by uploading the PDF.

```
diu-certchain/
├── frontend/       React website (public pages + student dashboard) — also the nginx gateway
├── backend/        Node.js / Express API — the ONLY part with secrets
│   ├── src/            API, security middleware, blockchain, IPFS, PDF template
│   ├── blockchain/     Solidity smart contract + Hardhat tests (18 tests)
│   ├── database/       schema.sql for Supabase
│   └── scripts/        create-admin.js
├── admin-panel/    React admin panel, served at /superadmin
└── docker-compose.yml
```

---

## বাংলায় দ্রুত সেটআপ

1. **Supabase SQL:** Supabase → SQL Editor-এ `backend/database/schema.sql`-এর পুরো লেখা পেস্ট করে **Run** করুন। এটা আগের (পুরোনো) schema মুছে নতুন schema বসাবে।
2. **Supabase Auth URL:** Authentication → URL Configuration-এ *Site URL* দিন `http://localhost:8080`, আর Redirect URLs-এ যোগ করুন `http://localhost:8080/**`।
3. **চালু করুন:** কম্পিউটারে Docker Desktop চালু রাখুন, তারপর এই ফোল্ডারে চালান:
   ```bash
   docker compose up -d --build
   ```
4. **Admin তৈরি করুন** (একবারই করতে হবে):
   ```bash
   docker compose exec backend node scripts/create-admin.js admin@diu.edu.bd "StrongPass123!" "Registrar Office"
   ```
5. ওয়েবসাইট খুলুন http://localhost:8080 এ, আর admin panel খুলুন http://localhost:8080/superadmin এ।

আপনার Supabase key আর Pinata JWT আগেই `backend/.env` ফাইলে বসানো আছে। এই ফাইল কখনো GitHub-এ upload করবেন না।

---

## Requirements implemented

| Area | What it does |
|---|---|
| Landing page | DIU logo, certificate verification box, services bar, Log in / Register (top-right), Policy · Terms · Contact in the footer |
| Registration | DIU e-mail only: checked in the browser, by the API and by a database trigger. Also collects full name, student ID (`221-15-1234`), department grouped by faculty, Major / Non-Major and major area |
| Dashboard home | Apply, Issue / Report and Certificate options, plus Notifications, Profile and Settings |
| Apply | Form: full name, student ID, department, major / non-major, CGPA (2.00–4.00). Goes to the admin as a **New request** |
| Issue / Report | Left-side list: Name, Department, Major / Non-Major, CGPA. Each shows the existing value and a new-value field. Submitting sends a **Modify request**. The certificate changes only after approval |
| Certificate | Full-screen view and PDF download, once approved and visible |
| Notifications | Application received, approved, rejected, correction approved, certificate available, revoked |
| Profile | Username taken from the e-mail address, plus the student's details |
| Settings | Dark theme, policies, change password, sign out |
| Admin panel `/superadmin` | Separate app and separate login (students are refused). Dashboard; **right-side bar** with Requested → New requests / Modify requests; lists show e-mails only; clicking an e-mail opens a side panel with before / after values, editable final values and ✕ Reject / ✓ Approve |
| Resolution | Search by e-mail, certificate ID or student ID; **status ON / OFF** hides or shows the certificate to the student; PDF preview, version history, revoke |
| Public verification | `/verify/DIU-000001` shows Valid, Superseded, Revoked or Not found, the version history and the blockchain record. Verify by PDF compares the file's SHA-256 fingerprint in the browser |
| SEO | Per-page titles and descriptions, Open Graph, JSON-LD, `robots.txt`, `sitemap.xml` (generated from `VITE_SITE_URL`), `manifest.webmanifest`, favicon and logo PNGs, `.well-known/security.txt`. The admin panel is `noindex` |

DIU departments are listed in `backend/database/schema.sql`. There are 30 departments in 5 faculties, taken from the university's *Faculties and Departments* page. Software Engineering has the majors Cyber Security, Data Science and Robotics & Embedded Systems; for other departments the student types the major area.

Each department has a `degree` title, which is printed on the certificate. Check these titles with the registrar office, and edit them in the `departments` table if any differ.

## Security design

- **Three separate parts, separate containers.** The browser never talks to the database: every table has row-level security with no policies for `anon` or `authenticated`, and only the backend (service-role key) can read or write. Supabase is used in the browser for login only.
- **Network isolation (docker-compose).**
  - Only the gateway is published to the outside.
  - The backend, admin panel and blockchain node sit on internal networks.
  - The admin panel holds no secrets and has no internet access.
  - The blockchain node is reachable only from the backend.
  - All containers run read-only, with no Linux capabilities and `no-new-privileges`. They run as non-root users, except the local blockchain node, which runs as root with no capabilities on an internal network only.
- **Backend:**
  - Helmet headers: strict CSP and no `x-powered-by`.
  - CORS allow-list.
  - Rate limits: global, verification, submission and admin.
  - Strict validation: unknown fields are rejected, names are checked, CGPA must be 2–4, and the student ID format is enforced.
  - Request bodies are limited to 16 KB, with HPP protection and an audit log of every admin action.
  - Admin access requires both `app_metadata.role = admin` (set only on the server) and `profiles.role = admin`.
  - Students cannot approve their own requests, and requests cannot be approved twice.
- **Gateway nginx:** CSP, X-Frame-Options, Referrer-Policy, Permissions-Policy and COOP headers; a request-rate limit; hidden files blocked; and an optional IP allow-list for `/superadmin` (`frontend/nginx/admin-access.conf`).
- **Sessions:** the admin and student sessions use different storage keys, so they never mix.
- **Data on the blockchain:** only the certificate number, name, file fingerprint, IPFS CID and status. On the public page the student ID is partly masked, and the e-mail is never shown.

## Running without Docker (development)

```bash
# 1  blockchain (terminal 1)
cd backend/blockchain && npm install && npx hardhat node
# 2  backend (terminal 2) — in backend/.env set CHAIN_RPC_URL=http://127.0.0.1:8545 and DATA_DIR=./data
cd backend && npm install && npm run dev
# 3  website (terminal 3)
cd frontend && npm install && npm run dev        # http://localhost:5173
# 4  admin panel (terminal 4)
cd admin-panel && npm install && npm run dev     # http://localhost:5174/superadmin/
```

## Blockchain network

- **Default (Docker):** a local Anvil node keeps its state in a Docker volume. The contract is deployed automatically the first time the backend starts.
- **Sepolia testnet:** in `backend/.env` set:
  ```
  CHAIN_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
  CHAIN_ID=11155111
  CHAIN_NAME=Sepolia
  ISSUER_PRIVATE_KEY=<your test wallet key, with Sepolia ETH>
  EXPLORER_URL=https://sepolia.etherscan.io
  ```
  Then restart. Transactions get Etherscan links automatically.

Contract tests: `cd backend/blockchain && npx hardhat test` (18 passing). These are the gas costs:

| Operation | Gas used | Share of the 30M block limit |
|---|---|---|
| Deploy contract | ~1.30M | 4.3% |
| Issue certificate | ~232k | 0.77% |
| Revoke certificate | ~77k | 0.26% |

## Official logo

The site ships with a neutral placeholder seal. To use the official DIU logo (with permission), add two files:

- `frontend/public/diu-logo.png` and `admin-panel/public/diu-logo.png` (header logo)
- `backend/assets/university-logo.png` (logo printed on the certificate)

## Going live checklist

- Serve over HTTPS, then enable HSTS in `frontend/nginx/security-headers.conf`.
- Set your real domain in `VITE_SITE_URL` (frontend), and in `PUBLIC_SITE_URL` and `CORS_ORIGINS` (backend).
- Rotate the Supabase service-role key and the Pinata JWT, because they were shared in chat.
- Restrict `/superadmin` to the university network in `admin-access.conf`.
- Use Sepolia (or another persistent network) with your own issuer wallet. Never reuse the public Anvil test key.
#   a s h i q 2 3 1 - b l o c k c h a i n - c e r t i f i c a t e - v e r i f i c a t i o n  
 #   a s h i q 2 3 1 - b l o c k c h a i n - c e r t i f i c a t e - v e r i f i c a t i o n  
 