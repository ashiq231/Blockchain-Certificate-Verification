import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, FilePlus2, FilePen, FileDown, Search, Link2, QrCode } from "lucide-react";
import Seo from "../components/Seo.jsx";
import Guilloche from "../components/Guilloche.jsx";
import { parseCertId } from "../lib/format.js";

export default function Home() {
  const nav = useNavigate();
  const [id, setId] = useState("");
  const [err, setErr] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const label = parseCertId(id);
    if (!label) return setErr("Enter a Certificate ID (DIU-000124), Student ID, or Email.");
    nav(`/verify/${encodeURIComponent(label)}`);
  };

  return (
    <main id="main">
      <Seo path="/" description="Verify Daffodil International University academic certificates on the blockchain using the Certificate ID or QR code." />
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <h1>Every DIU certificate, verifiable in seconds.</h1>
            <p className="lead">
              Certificates issued by Daffodil International University are registered on an Ethereum smart contract and stored on IPFS.
              Employers and institutions can confirm one without calling the registrar office.
            </p>
            <div className="row" style={{ marginTop: 24 }}>
              <Link className="btn btn-lg" to="/register">Register with DIU e-mail</Link>
              <Link className="btn btn-quiet btn-lg" to="/login">Log in</Link>
            </div>
            <div className="hero-meta">
              <span><ShieldCheck size={18} /> Tamper-evident record</span>
              <span><QrCode size={18} /> QR code on every certificate</span>
              <span><Link2 size={18} /> Version history kept</span>
            </div>
          </div>

          <form className="verify-card" onSubmit={submit} aria-labelledby="verify-title">
            <Guilloche />
            <h2 id="verify-title">Verify a certificate</h2>
            <p className="muted" style={{ marginBottom: 0 }}>Type the Certificate ID, Student ID, or DIU email.</p>
            <div className="verify-input">
              <label htmlFor="cert-id" className="sr-only">Certificate ID, Student ID, or Email</label>
              <input id="cert-id" type="text" inputMode="text" autoComplete="off" placeholder="DIU-000124 or Student ID"
                value={id} onChange={(e) => { setId(e.target.value); setErr(""); }} aria-invalid={!!err} aria-describedby="cert-id-err" />
              <button className="btn btn-lg" type="submit"><Search size={18} /> Verify</button>
            </div>
            {err && <div id="cert-id-err" className="field-error">{err}</div>}
            <div className="seal-line">
              <ShieldCheck size={18} color="var(--seal)" />
              <span>Result comes straight from the blockchain. <Link to="/verify#file">Have the PDF? Check the file instead.</Link></span>
            </div>
          </form>
        </div>
      </section>

      <section className="services" aria-label="Services">
        <div className="container services-bar">
          <Link className="service" to="/verify">
            <span className="ico"><ShieldCheck size={22} /></span>
            <span><strong>Verify certificate</strong><span>By ID, QR code or PDF file</span></span>
          </Link>
          <Link className="service" to="/dashboard/apply">
            <span className="ico"><FilePlus2 size={22} /></span>
            <span><strong>Apply for certificate</strong><span>Submit your academic details</span></span>
          </Link>
          <Link className="service" to="/dashboard/issue">
            <span className="ico"><FilePen size={22} /></span>
            <span><strong>Report an issue</strong><span>Correct name, department, major or CGPA</span></span>
          </Link>
          <Link className="service" to="/dashboard/certificate">
            <span className="ico"><FileDown size={22} /></span>
            <span><strong>Download certificate</strong><span>View full screen or save the PDF</span></span>
          </Link>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>How a certificate is issued</h2>
          <ol className="steps">
            <li><strong>Register</strong><span>Create an account with your @diu.edu.bd e-mail, department and major.</span></li>
            <li><strong>Apply</strong><span>Submit your full name, student ID, department, major and CGPA.</span></li>
            <li><strong>Registrar approves</strong><span>The office checks your record. The certificate is generated and written to the blockchain.</span></li>
            <li><strong>Share and verify</strong><span>Download the PDF. Anyone can check it with the Certificate ID or QR code.</span></li>
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container split-2">
          <div>
            <h2>What a verification tells you</h2>
            <p className="muted">Records are never deleted. A correction creates a new version that links back to the old one, so a verifier always sees the current certificate.</p>
          </div>
          <div className="status-legend">
            <div><span className="badge badge-valid">Valid</span><span>Issued by the university and currently in force.</span></div>
            <div><span className="badge badge-superseded">Superseded</span><span>Replaced by a corrected version. The page links to the latest one.</span></div>
            <div><span className="badge badge-revoked">Revoked</span><span>Withdrawn by the university. Do not accept it.</span></div>
            <div><span className="badge badge-neutral">Not found</span><span>No certificate with this ID or file exists.</span></div>
          </div>
        </div>
      </section>
    </main>
  );
}
