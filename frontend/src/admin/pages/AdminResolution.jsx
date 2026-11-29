import { useEffect, useState } from "react";
import { Search, X, FileText } from "lucide-react";
import { api, pdfUrl } from "../lib/adminApi.js";
import { fmtDate, majorText } from "../../lib/format.js";
import Notice from "../../components/Notice.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

export default function AdminResolution() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);

  const search = async (e) => {
    e?.preventDefault();
    setErr("");
    try { setRows((await api(`/admin/certificates?q=${encodeURIComponent(q.trim())}`)).certificates); }
    catch (e2) { setErr(e2.message); }
  };
  useEffect(() => { search(); }, []); // eslint-disable-line

  const toggle = async (row) => {
    try {
      const r = await api(`/admin/certificates/${row.certificateId}/visibility`, { method: "PATCH", body: { visible: !row.visible } });
      setRows((rs) => rs.map((x) => (x.certNo === row.certNo ? { ...x, visible: r.visible } : x)));
    } catch (e) { setErr(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Resolution</h1><p>Find any student's certificate by e-mail, certificate ID or student ID. Turn its status off to hide it from the student.</p></div>
      </div>
      <form className="search-bar" onSubmit={search} role="search">
        <label htmlFor="q" className="sr-only">Search</label>
        <input id="q" type="search" placeholder="Student ID or Certificate ID or Email" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-lg"><Search size={18} /> Search</button>
      </form>
      <div style={{ marginTop: 18 }}>
        {err && <Notice type="error">{err}</Notice>}
        {rows && (
          <div className="table-wrap" style={{ marginTop: err ? 12 : 0 }}>
            {rows.length === 0 ? <p className="empty">No certificates match “{q}”.</p> : (
              <table>
                <thead><tr><th>Certificate</th><th>Student</th><th>Status</th><th>Issued</th><th>Shown to student</th></tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.certNo}>
                      <td><button className="btn btn-quiet btn-sm" onClick={() => setOpen(c.certificateId)}>{c.certificateId}</button></td>
                      <td><strong>{c.fullName}</strong><div className="small muted break">{c.email} · {c.studentId}</div></td>
                      <td><StatusBadge status={c.status} /></td>
                      <td className="small">{fmtDate(c.issuedAt)}</td>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <label className="switch">
                            <input type="checkbox" role="switch" aria-label={`Show ${c.certificateId} to student`} checked={c.visible} onChange={() => toggle(c)} />
                            <span className="track" />
                          </label>
                          <span className="small">{c.visible ? "On" : "Off"}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
      {open && <CertDrawer id={open} onClose={() => setOpen(null)} onChanged={search} />}
    </>
  );
}

function CertDrawer({ id, onClose, onChanged }) {
  const [d, setD] = useState(null);
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState(null);
  const [reason, setReason] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = () => api(`/admin/certificates/${id}`).then(setD).catch((e) => setMsg({ type: "error", text: e.message }));
  useEffect(() => {
    load();
    let u = "";
    pdfUrl(`/admin/certificates/${id}/pdf`).then((x) => { u = x; setUrl(x); }).catch(() => { });
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); if (u) URL.revokeObjectURL(u); };
  }, [id]); // eslint-disable-line

  const revoke = async () => {
    const clean = reason.trim();
    if (clean.length < 5) return setMsg({ type: "error", text: "Give a reason (at least 5 characters). It is stored on the blockchain." });
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await api(`/admin/certificates/${id}/revoke`, { method: "POST", body: { reason: clean } });
      setMsg({ type: "ok", text: res.reconciled ? "State synchronized: Certificate confirmed REVOKED on blockchain." : "Certificate revoked on the blockchain." });
      setRevoking(false);
      setReason("");
      await load();
      onChanged();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  const reconcile = async () => {
    try {
      const res = await api(`/admin/certificates/${id}/reconcile`, { method: "POST" });
      setMsg({ type: "ok", text: res.reconciled ? `Reconciled: Status updated to ${res.newStatus}.` : "Database is already in sync with blockchain." });
      load(); onChanged();
    } catch (e) { setMsg({ type: "error", text: e.message }); }
  };

  const c = d?.certificate;
  const isMismatched = d?.onchain && c && c.status !== d.onchain.status && d.onchain.status !== "NONE";

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={`Certificate ${id}`}>
        <div className="drawer-head">
          <div style={{ flex: 1 }}><h2>{id}</h2>{c && <div className="small muted">{c.email}</div>}</div>
          {url && <a className="btn btn-quiet btn-sm" href={url} target="_blank" rel="noopener noreferrer"><FileText size={15} /> Open PDF</a>}
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="drawer-body stack">
          {msg && <Notice type={msg.type}>{msg.text}</Notice>}
          {isMismatched && (
            <div className="panel stack" style={{ border: "1px solid #eab308", background: "rgba(234, 179, 8, 0.1)", padding: 14, borderRadius: 8 }}>
              <strong style={{ color: "#ca8a04" }}>⚠️ State Mismatch Detected</strong>
              <p className="small">
                Database indicates <strong>{c.status}</strong>, but the blockchain contract status is <strong>{d.onchain.status}</strong>.
              </p>
              <button className="btn btn-sm btn-primary" onClick={reconcile}>
                Reconcile & Heal Database State
              </button>
            </div>
          )}
          {c && (
            <>
              {url && <div className="cert-frame"><iframe title="Certificate" src={url} style={{ height: 330 }} /></div>}
              <dl className="facts">
                <dt>Status (database)</dt><dd><StatusBadge status={c.status} /></dd>
                <dt>Status (blockchain)</dt><dd>{d.onchain ? <StatusBadge status={d.onchain.status} /> : "Unavailable"}</dd>
                <dt>Shown to student</dt><dd>{c.visible ? "On" : "Off"}</dd>
                <dt>Name</dt><dd>{c.full_name}</dd>
                <dt>Student ID</dt><dd>{c.student_id}</dd>
                <dt>Department</dt><dd>{c.department_name}</dd>
                <dt>Major</dt><dd>{majorText(c.major_type, c.major_area)}</dd>
                <dt>CGPA</dt><dd>{Number(c.cgpa).toFixed(2)}</dd>
                <dt>Issued</dt><dd>{fmtDate(c.issued_at, true)}</dd>
                <dt>Versions</dt><dd>{d.history.join(" → ") || "—"}</dd>
                <dt>Transaction</dt><dd className="hash">{c.tx_hash}</dd>
                <dt>IPFS CID</dt><dd className="hash">{c.ipfs_cid}</dd>
                {c.revoke_reason && <><dt>Revoked</dt><dd>{fmtDate(c.revoked_at, true)} — {c.revoke_reason}</dd></>}
              </dl>
              {(c.status === "VALID" || (d.onchain && d.onchain.status === "VALID")) && (revoking ? (
                <div className="panel stack" style={{ border: "1px solid var(--alert)" }}>
                  {msg && <Notice type={msg.type}>{msg.text}</Notice>}
                  <div className="field">
                    <label htmlFor="rr">Reason for revoking (public, stored on-chain)</label>
                    <input
                      id="rr"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Forged documents or disciplinary action"
                      maxLength={200}
                      disabled={submitting}
                      autoFocus
                    />
                  </div>
                  <div className="row">
                    <button className="btn btn-danger" onClick={revoke} disabled={submitting || reason.trim().length < 5}>
                      {submitting ? "Revoking on Blockchain…" : "Revoke permanently"}
                    </button>
                    <button className="btn btn-quiet" onClick={() => { setRevoking(false); setMsg(null); }} disabled={submitting}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button className="btn btn-quiet" onClick={() => { setRevoking(true); setMsg(null); }}>Revoke this certificate…</button>
              ))}
            </>
          )}
        </div>
      </aside>
    </>
  );
}
