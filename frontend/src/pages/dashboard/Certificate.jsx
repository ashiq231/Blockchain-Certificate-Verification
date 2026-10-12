import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Maximize2, Download, X, ShieldCheck } from "lucide-react";
import { api, pdfUrl, saveFile } from "../../lib/api.js";
import { fmtDate } from "../../lib/format.js";
import Notice from "../../components/Notice.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

export default function Certificate() {
  const [state, setState] = useState(null);
  const [url, setUrl] = useState("");
  const [full, setFull] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let objectUrl = "";
    api("/student/certificate").then(async (s) => {
      setState(s);
      if (s.certificate) {
        objectUrl = await pdfUrl("/student/certificate/pdf");
        setUrl(objectUrl);
      }
    }).catch((e) => setErr(e.message));
    return () => objectUrl && URL.revokeObjectURL(objectUrl);
  }, []);

  useEffect(() => {
    if (!full) return;
    const onKey = (e) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [full]);

  if (err) return <Notice type="error" title="Could not load your certificate">{err}</Notice>;
  if (!state) return <p className="muted">Loading…</p>;

  if (!state.certificate) {
    return (
      <>
        <div className="page-head"><div><h1>Certificate</h1></div></div>
        {state.hidden ? (
          <Notice type="warn" title="Your certificate is not available right now">The registrar office has temporarily withheld it. Contact the office for details.</Notice>
        ) : state.pendingApplication ? (
          <Notice title="Your application is being reviewed">You will be notified as soon as the registrar office approves it.</Notice>
        ) : (
          <Notice title="No certificate yet">Submit an application first. <Link to="/dashboard/apply">Apply for your certificate</Link></Notice>
        )}
      </>
    );
  }

  const c = state.certificate;
  const file = `${c.certificateId}.pdf`;
  return (
    <>
      <div className="page-head">
        <div><h1>Your certificate</h1><p>{c.certificateId} · issued {fmtDate(c.issuedAt)}</p></div>
        <div className="row">
          <button className="btn btn-quiet" onClick={() => setFull(true)} disabled={!url}><Maximize2 size={17} /> Full screen</button>
          <button className="btn" onClick={() => saveFile(url, file)} disabled={!url}><Download size={17} /> Download PDF</button>
        </div>
      </div>
      <div className="cert-frame">{url ? <iframe title={`Certificate ${c.certificateId}`} src={url} /> : <p className="empty">Loading the certificate file…</p>}</div>
      {url && <p className="small muted" style={{ marginTop: 8 }}>Certificate not showing on your phone? <a href={url} target="_blank" rel="noopener noreferrer">Open the PDF</a></p>}
      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <h3>Details</h3>
          <div className="row"><StatusBadge status={c.status} /><Link className="small" to={`/verify/${c.certificateId}`}><ShieldCheck size={15} /> Public verification page</Link></div>
        </div>
        <dl className="facts">
          <dt>Name</dt><dd>{c.fullName}</dd>
          <dt>Student ID</dt><dd>{c.studentId}</dd>
          <dt>Degree</dt><dd>{c.degree}</dd>
          <dt>Department</dt><dd>{c.department}</dd>
          <dt>Major</dt><dd>{c.major}</dd>
          <dt>CGPA</dt><dd className="num">{c.cgpa} / 4.00</dd>
          {c.previousCertificateId && <><dt>Replaces</dt><dd>{c.previousCertificateId}</dd></>}
          <dt>Transaction</dt><dd className="hash">{c.txHash}</dd>
          <dt>IPFS CID</dt><dd className="hash">{c.ipfsCid}</dd>
        </dl>
      </div>
      {full && (
        <div className="fullscreen" role="dialog" aria-modal="true" aria-label="Certificate full screen">
          <div className="fullscreen-bar">
            <strong>{c.certificateId}</strong>
            <span className="spacer" />
            <button className="btn btn-sm btn-seal" onClick={() => saveFile(url, file)}><Download size={15} /> Download PDF</button>
            <button className="btn btn-sm btn-quiet" style={{ color: "#fff", borderColor: "#5b6b92" }} onClick={() => setFull(false)} autoFocus><X size={15} /> Close</button>
          </div>
          <iframe title="Certificate full screen" src={url} />
        </div>
      )}
    </>
  );
}
