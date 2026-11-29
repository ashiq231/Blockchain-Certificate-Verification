import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Check, X, ArrowRight, AlertTriangle, Search, FileText, Maximize2 } from "lucide-react";
import Seo from "../components/Seo.jsx";
import Notice from "../components/Notice.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { api } from "../lib/api.js";
import { parseCertId, fmtDate, sha256File } from "../lib/format.js";

const HEAD = {
  VALID: ["valid", <Check key="i" size={30} />, "Certificate is authentic and valid", "Issued by Daffodil International University and recorded on the blockchain."],
  SUPERSEDED: ["superseded", <ArrowRight key="i" size={28} />, "This version has been replaced", "A corrected version of this certificate exists. Check the latest version."],
  REVOKED: ["revoked", <X key="i" size={30} />, "Certificate has been revoked", "The university withdrew this certificate. It must not be accepted."],
  NOT_FOUND: ["notfound", <AlertTriangle key="i" size={26} />, "No certificate found", "Nothing on the blockchain matches what you entered."],
};

export default function Verify() {
  const { id: param } = useParams();
  const [qs] = useSearchParams();
  const loc = useLocation();
  const nav = useNavigate();
  const [tab, setTab] = useState(loc.hash === "#file" ? "file" : "id");
  const [input, setInput] = useState(param || "");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);

  const loadVerify = (targetParam, isQr = false) => {
    if (!targetParam) { setResult(null); return; }
    const label = parseCertId(targetParam);
    if (!label) { setErr("Enter a valid Student ID or Email."); return; }
    setInput(label);
    setBusy(true); setErr(""); setResult(null);
    api(`/public/verify/${encodeURIComponent(label)}${isQr ? "?src=qr" : ""}`, { auth: false })
      .then(setResult).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  };

  useEffect(() => {
    loadVerify(param, qs.get("src") === "qr");
  }, [param]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitId = (e) => {
    e.preventDefault();
    const val = input.trim();
    if (!val) return setErr("Enter a Student ID or Email.");
    const label = parseCertId(val);
    if (encodeURIComponent(label) === param) {
      loadVerify(label);
    } else {
      nav(`/verify/${encodeURIComponent(label)}`);
    }
  };

  const submitFile = async (e) => {
    e.preventDefault();
    if (!file) return setErr("Choose the certificate PDF first.");
    if (file.type !== "application/pdf") return setErr("Only PDF files can be checked.");
    setBusy(true); setErr(""); setResult(null);
    try {
      const hash = await sha256File(file);
      const r = await api("/public/verify-hash", { method: "POST", body: { hash }, auth: false });
      setResult(r.found ? r : { found: false, byFile: true, hash });
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <main id="main" className="container" style={{ paddingTop: 40 }}>
      <Seo title={param ? `Verify ${param}` : "Verify a certificate"} path={param ? `/verify/${param}` : "/verify"}
        description="Check a Daffodil International University certificate on the blockchain by Certificate ID, Student ID, email, QR code or PDF file." />
      <div className="page-head">
        <div>
          <h1>Verify a certificate</h1>
          <p>No account needed. The result is read from the blockchain.</p>
        </div>
      </div>

      <div className="panel">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "id"} onClick={() => setTab("id")}>Student ID / Email</button>
          <button role="tab" aria-selected={tab === "file"} onClick={() => setTab("file")}>Upload PDF</button>
        </div>
        {tab === "id" ? (
          <form className="verify-input" onSubmit={submitId} style={{ marginTop: 0 }}>
            <label htmlFor="vid" className="sr-only">Student ID or Email</label>
            <input id="vid" type="text" placeholder="Student ID or Email" value={input} autoComplete="off" onChange={(e) => { setInput(e.target.value); setErr(""); }} />
            <button className="btn btn-lg" disabled={busy}><Search size={18} /> {busy ? "Checking…" : "Verify"}</button>
          </form>
        ) : (
          <form className="form" onSubmit={submitFile}>
            <div className="field">
              <label htmlFor="vfile">Certificate PDF</label>
              <input id="vfile" type="file" accept="application/pdf" onChange={(e) => { setFile(e.target.files[0] || null); setErr(""); }} />
              <div className="hint">The file stays on your device. Only its SHA-256 fingerprint is compared with the blockchain record.</div>
            </div>
            <div><button className="btn" disabled={busy}>{busy ? "Checking…" : "Check file"}</button></div>
          </form>
        )}
      </div>

      <div style={{ marginTop: 22 }} aria-live="polite">
        {err && <Notice type="error" title="Could not verify">{err}</Notice>}
        {result && <Result r={result} />}
      </div>
    </main>
  );
}

function Result({ r }) {
  const key = r.found ? r.status : "NOT_FOUND";
  const [cls, icon, title, sub] = HEAD[key] || HEAD.NOT_FOUND;
  if (!r.found) {
    return (
      <div className={`result ${cls}`}>
        <div className="result-head"><div className="mark">{icon}</div><div><h2>{title}</h2><p>{sub}</p></div></div>
        <div className="result-body" style={{ display: "block" }}>
          {r.byFile
            ? <p>The fingerprint of this file does not match any issued certificate. The file may have been edited, or it was not issued through DIU CertChain.</p>
            : <p>Check that you typed the Student ID or Email correctly, for example <strong>221-15-1234</strong>.</p>}
          {r.hash && <p className="hash break muted">{r.hash}</p>}
        </div>
      </div>
    );
  }
  const h = r.holder;
  const pdfSrc = r.published
    ? `${import.meta.env.VITE_API_URL || "/api"}/public/verify/${r.certificateId}/pdf`
    : null;
  return (
    <div className={`result ${cls}`}>
      <div className="result-head"><div className="mark">{icon}</div><div><h2>{title}</h2><p>{sub}</p></div></div>
      <div style={{ padding: "18px 26px 0" }} className="stack">
        {r.fileMatched && <Notice type="ok" title="File matches">This PDF is identical to the certificate registered on the blockchain.</Notice>}
        {r.status === "REVOKED" && <Notice type="error" title={`Revoked on ${fmtDate(r.revokedAt)}`}>Reason: {r.revokeReason}</Notice>}
        {r.latestVersion && (
          <Notice type="warn" title={`Latest version: ${r.latestVersion.certificateId}`}>
            <Link to={`/verify/${r.latestVersion.certificateId}`}>Verify the latest version</Link>
          </Notice>
        )}
        {!r.published && <Notice title="Details not published">The university has not published the holder's details for this certificate. The blockchain status above is still authoritative.</Notice>}
      </div>
      <div className="result-body" style={{ gridTemplateColumns: "1fr" }}>
        <div>
          <h3>Certificate</h3>
          <dl className="facts">
            <dt>Status</dt><dd><StatusBadge status={r.status} /></dd>
            {h && <><dt>Name</dt><dd>{h.fullName}</dd></>}
            {h && <><dt>Student ID</dt><dd>{h.studentId}</dd></>}
            {h && <><dt>Degree</dt><dd>{h.degree}</dd></>}
            {h && <><dt>Department</dt><dd>{h.department}</dd></>}
            {h && <><dt>Major</dt><dd>{h.major}</dd></>}
            {h && <><dt>CGPA</dt><dd className="num">{h.cgpa} / 4.00</dd></>}
            <dt>Issued</dt><dd>{fmtDate(r.issuedAt)}</dd>
            <dt>University</dt><dd>{r.university}</dd>
          </dl>
        </div>
        {pdfSrc && (
          <div style={{ marginTop: 20 }}>
            <h3>Certificate PDF</h3>
            <div className="cert-frame" style={{ marginTop: 10 }}>
              <iframe title={`Certificate ${r.certificateId}`} src={pdfSrc} />
            </div>
            <a className="btn btn-quiet" style={{ marginTop: 10 }} href={pdfSrc} target="_blank" rel="noopener noreferrer">
              <FileText size={17} /> Open in new tab
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
