import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Check, X, ArrowRight, AlertTriangle, Search, FileText } from "lucide-react";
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

  useEffect(() => {
    if (!param) { setResult(null); return; }
    const label = parseCertId(param);
    if (!label) { setErr("Enter a valid Certificate ID, Student ID, or Email."); return; }
    setInput(label);
    setBusy(true); setErr(""); setResult(null);
    api(`/public/verify/${encodeURIComponent(label)}${qs.get("src") === "qr" ? "?src=qr" : ""}`, { auth: false })
      .then(setResult).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  }, [param]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitId = (e) => {
    e.preventDefault();
    const val = input.trim();
    if (!val) return setErr("Enter a Certificate ID, Student ID, or Email.");
    const label = parseCertId(val);
    nav(`/verify/${encodeURIComponent(label)}`);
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
          <button role="tab" aria-selected={tab === "id"} onClick={() => setTab("id")}>Certificate / Student ID / Email</button>
          <button role="tab" aria-selected={tab === "file"} onClick={() => setTab("file")}>Upload PDF</button>
        </div>
        {tab === "id" ? (
          <form className="verify-input" onSubmit={submitId} style={{ marginTop: 0 }}>
            <label htmlFor="vid" className="sr-only">Certificate ID, Student ID, or Email</label>
            <input id="vid" type="text" placeholder="DIU-000124, Student ID or Email" value={input} autoComplete="off" onChange={(e) => { setInput(e.target.value); setErr(""); }} />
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
            : <p>Check that you typed the ID exactly as printed, for example <strong>DIU-000124</strong>.</p>}
          {r.hash && <p className="hash break muted">{r.hash}</p>}
        </div>
      </div>
    );
  }
  const h = r.holder;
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
      <div className="result-body">
        <div>
          <h3>Certificate</h3>
          <dl className="facts">
            <dt>Certificate ID</dt><dd>{r.certificateId}</dd>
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
          {r.published && (
            <a className="btn btn-quiet" style={{ marginTop: 16 }} href={`${import.meta.env.VITE_API_URL || "/api"}/public/verify/${r.certificateId}/pdf`} target="_blank" rel="noopener noreferrer">
              <FileText size={17} /> Open certificate PDF
            </a>
          )}
        </div>
        <div>
          <h3>Blockchain record</h3>
          <dl className="facts">
            <dt>Network</dt><dd>{r.blockchain.network}</dd>
            <dt>Transaction</dt><dd className="hash">{r.blockchain.explorer && r.blockchain.txHash
              ? <a href={`${r.blockchain.explorer}/tx/${r.blockchain.txHash}`} target="_blank" rel="noopener noreferrer">{r.blockchain.txHash}</a>
              : r.blockchain.txHash || "—"}</dd>
            <dt>Block</dt><dd className="num">{r.blockchain.blockNumber ?? "—"}</dd>
            <dt>File fingerprint</dt><dd className="hash">{r.blockchain.fileHash}</dd>
            <dt>IPFS CID</dt><dd className="hash">{r.blockchain.ipfsCid}</dd>
            <dt>Issuer address</dt><dd className="hash">{r.blockchain.issuer}</dd>
          </dl>
          {r.versions.length > 1 && (
            <>
              <h3 style={{ marginTop: 22 }}>Version history</h3>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Version</th><th>Certificate ID</th><th>Status</th><th>Issued</th></tr></thead>
                  <tbody>
                    {r.versions.map((v, i) => (
                      <tr key={v.certNo} style={v.current ? { background: "var(--ink-soft)" } : undefined}>
                        <td>v{i + 1}</td>
                        <td>{v.current ? <strong>{v.certificateId}</strong> : <Link to={`/verify/${v.certificateId}`}>{v.certificateId}</Link>}</td>
                        <td><StatusBadge status={v.status} /></td>
                        <td>{fmtDate(v.issuedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
