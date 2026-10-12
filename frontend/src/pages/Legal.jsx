import { Link } from "react-router-dom";
import Seo from "../components/Seo.jsx";

const UPDATED = "12 October 2026";

export function Privacy() {
  return (
    <main id="main" className="container" style={{ paddingTop: 40 }}>
      <Seo title="Privacy policy" path="/privacy" description="How DIU CertChain collects, stores and protects student data." />
      <article className="prose">
        <h1>Privacy policy</h1>
        <p className="muted">Last updated {UPDATED}</p>
        <h2>What we collect</h2>
        <ul>
          <li>Account data: your DIU e-mail address, full name, student ID, department, major or non-major, and CGPA.</li>
          <li>Requests you submit: certificate applications and correction requests, with the reason you give.</li>
          <li>Verification logs: the Certificate ID checked, the method and the result. IP addresses are stored only as a one-way hash.</li>
        </ul>
        <h2>What is written to the blockchain</h2>
        <p>Only the certificate number, the holder's name, the SHA-256 fingerprint of the PDF, its IPFS address, the status and the issuer address are recorded on-chain. Blockchain records cannot be deleted; a correction adds a new version instead.</p>
        <h2>Who can see your data</h2>
        <ul>
          <li>You can see your own profile, requests and certificate.</li>
          <li>Authorised registrar staff can see requests and certificates to review them.</li>
          <li>Anyone with your Certificate ID can see the certificate's status. Your name, degree, department, major and CGPA are shown only while your certificate is published. Your student ID is partly masked and your e-mail is never shown.</li>
        </ul>
        <h2>How it is protected</h2>
        <p>Data is stored in a PostgreSQL database with row-level security. Browsers cannot read the database directly; every request passes through the authenticated API. Connections are encrypted with HTTPS.</p>
        <h2>Your choices</h2>
        <p>You can correct certificate details through <Link to="/dashboard/issue">Issue / Report</Link>. To close your account, contact the registrar office.</p>
      </article>
    </main>
  );
}

export function Terms() {
  return (
    <main id="main" className="container" style={{ paddingTop: 40 }}>
      <Seo title="Terms and conditions" path="/terms" description="Terms for using DIU CertChain." />
      <article className="prose">
        <h1>Terms and conditions</h1>
        <p className="muted">Last updated {UPDATED}</p>
        <h2>Eligibility</h2>
        <p>Accounts are for current and former Daffodil International University students with a university e-mail address.</p>
        <h2>Accurate information</h2>
        <p>The details you submit must match your official university record. Submitting false information may lead to rejection, revocation of the certificate and disciplinary action.</p>
        <h2>Approval</h2>
        <p>A certificate is issued only after the registrar office approves your application. Corrections are applied only after approval and create a new certificate version.</p>
        <h2>Verification</h2>
        <p>The blockchain status shown on the verification page is the authoritative status of a certificate. A revoked or superseded certificate must not be accepted.</p>
        <h2>Account security</h2>
        <p>Keep your password private. You are responsible for activity on your account.</p>
        <h2>Project notice</h2>
        <p>DIU CertChain is a university project. Configure it with official approval before using it to issue real certificates.</p>
      </article>
    </main>
  );
}

export function Contact() {
  const email = import.meta.env.VITE_CONTACT_EMAIL;
  return (
    <main id="main" className="container" style={{ paddingTop: 40 }}>
      <Seo title="Contact" path="/contact" description="Contact the registrar office about DIU certificates." />
      <div className="page-head"><div><h1>Contact</h1><p>Questions about an application, a correction or a verification result.</p></div></div>
      <div className="split-2">
        <div className="panel">
          <h3>Office of the Registrar</h3>
          <p>Daffodil International University<br />Daffodil Smart City, Birulia, Savar<br />Dhaka-1216, Bangladesh</p>
          {email && <p>E-mail: <a href={`mailto:${email}`}>{email}</a></p>}
          <p><a href="https://daffodilvarsity.edu.bd" target="_blank" rel="noopener noreferrer">daffodilvarsity.edu.bd</a></p>
        </div>
        <div className="panel">
          <h3>Before you write</h3>
          <ul style={{ paddingLeft: 18, margin: 0 }}>
            <li>Wrong name, department, major or CGPA? Use <Link to="/dashboard/issue">Issue / Report</Link> in your dashboard.</li>
            <li>Checking a certificate? Use <Link to="/verify">Verify certificate</Link> — no account needed.</li>
            <li>Include your Certificate ID and student ID in every message.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}

export function NotFound() {
  return (
    <main id="main" className="container" style={{ paddingTop: 64 }}>
      <Seo title="Page not found" noindex />
      <h1>Page not found</h1>
      <p className="lead">The page you opened does not exist.</p>
      <div className="row"><Link className="btn" to="/">Go to home</Link><Link className="btn btn-quiet" to="/verify">Verify a certificate</Link></div>
    </main>
  );
}
