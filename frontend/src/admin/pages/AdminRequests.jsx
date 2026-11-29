import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { api } from "../lib/adminApi.js";
import { fmtDate } from "../../lib/format.js";
import Notice from "../../components/Notice.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

const FIELDS = [
  ["full_name", "Full name"],
  ["student_id", "Student ID"],
  ["department_code", "Department"],
  ["major_type", "Major / Non-Major"],
  ["major_area", "Major area"],
  ["cgpa", "CGPA"],
];
const STATUSES = [["PENDING", "Waiting"], ["APPROVED", "Approved"], ["REJECTED", "Rejected"]];

let deptCache;
const loadDepartments = () => (deptCache ||= api("/public/departments", { auth: false }).then((d) => d.departments));

export default function AdminRequests({ type, onChange }) {
  const [status, setStatus] = useState("PENDING");
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [openId, setOpenId] = useState(null);

  const load = () => { setList(null); api(`/admin/requests?type=${type}&status=${status}`).then((d) => setList(d.requests)).catch((e) => setErr(e.message)); };
  useEffect(() => { setOpenId(null); load(); }, [type, status]); // eslint-disable-line

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{type === "NEW" ? "New requests" : "Modify requests"}</h1>
          <p>{type === "NEW" ? "First-time certificate applications." : "Corrections requested on issued certificates."} Select an e-mail to review it.</p>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {STATUSES.map(([k, l]) => <button key={k} role="tab" aria-selected={status === k} onClick={() => setStatus(k)}>{l}</button>)}
      </div>
      {err && <Notice type="error">{err}</Notice>}
      <div className="panel" style={{ padding: 0 }}>
        {list === null ? <p className="empty">Loading…</p> : list.length === 0 ? <p className="empty">No {STATUSES.find((s) => s[0] === status)[1].toLowerCase()} requests.</p> : (
          <ul className="email-list">
            {list.map((r) => (
              <li key={r.id}>
                <button aria-current={openId === r.id} onClick={() => setOpenId(r.id)}>
                  <span className="break">{r.email}</span>
                  <span className="when">{fmtDate(status === "PENDING" ? r.createdAt : r.reviewedAt, true)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {openId && <RequestDrawer id={openId} onClose={() => setOpenId(null)} onDone={() => { setOpenId(null); load(); onChange?.(); }} />}
    </>
  );
}

function RequestDrawer({ id, onClose, onDone }) {
  const [r, setR] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [final, setFinal] = useState({});
  const [note, setNote] = useState("");
  const [mode, setMode] = useState("review"); // review | reject
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    Promise.all([api(`/admin/requests/${id}`), loadDepartments()]).then(([d, deps]) => {
      setR(d.request); setDepartments(deps); setFinal({ ...d.request.data, cgpa: Number(d.request.data.cgpa).toFixed(2) });
    }).catch((e) => setMsg({ type: "error", text: e.message }));
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id]); // eslint-disable-line

  const deptName = (c) => departments.find((d) => d.code === c)?.name || c || "—";
  const show = (k, v) => (k === "department_code" ? deptName(v) : k === "major_type" ? (v === "MAJOR" ? "Major" : "Non-Major") : k === "cgpa" ? Number(v).toFixed(2) : v || "—");
  const dept = departments.find((d) => d.code === final.department_code);
  const pending = r?.status === "PENDING";

  const approve = async () => {
    setBusy(true); setMsg({ type: "info", text: "Generating the certificate, uploading to IPFS and writing to the blockchain…" });
    const changes = {};
    for (const [k] of FIELDS) {
      const v = k === "cgpa" ? Number(final.cgpa) : (final[k] ?? "");
      const orig = k === "cgpa" ? Number(r.data.cgpa) : (r.data[k] ?? "");
      if (v !== orig) changes[k] = v;
    }
    if (final.major_type === "NON_MAJOR") changes.major_area = "";
    try {
      const res = await api(`/admin/requests/${id}/approve`, { method: "POST", body: { data: changes, note } });
      setMsg({ type: "ok", text: `Approved. ${res.certificate.certificateId} was issued (transaction ${res.certificate.txHash.slice(0, 18)}…).` });
      setTimeout(onDone, 1200);
    } catch (e) { setMsg({ type: "error", text: e.message }); setBusy(false); }
  };
  const reject = async () => {
    if (note.trim().length < 3) return setMsg({ type: "error", text: "Write the reason the student will see." });
    setBusy(true);
    try {
      await api(`/admin/requests/${id}/reject`, { method: "POST", body: { note: note.trim() } });
      onDone();
    } catch (e) { setMsg({ type: "error", text: e.message }); setBusy(false); }
  };

  const editor = (k) => {
    if (!pending) return show(k, r.data[k]);
    const set = (v) => setFinal({ ...final, [k]: v });
    if (k === "department_code") return <select value={final[k]} onChange={(e) => setFinal({ ...final, department_code: e.target.value, major_area: "" })}>{departments.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}</select>;
    if (k === "major_type") return <select value={final[k]} onChange={(e) => setFinal({ ...final, major_type: e.target.value, major_area: e.target.value === "NON_MAJOR" ? "" : final.major_area })}><option value="MAJOR">Major</option><option value="NON_MAJOR">Non-Major</option></select>;
    if (k === "major_area") {
      if (final.major_type !== "MAJOR") return <span className="muted">—</span>;
      return dept?.majors?.length
        ? <select value={final[k] || ""} onChange={(e) => set(e.target.value)}><option value="">Select</option>{dept.majors.map((m) => <option key={m}>{m}</option>)}</select>
        : <input value={final[k] || ""} onChange={(e) => set(e.target.value)} />;
    }
    if (k === "student_id" && r.type === "MODIFY") return final[k];
    return <input value={final[k] ?? ""} onChange={(e) => set(e.target.value)} inputMode={k === "cgpa" ? "decimal" : undefined} />;
  };

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Request details">
        <div className="drawer-head">
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>{r?.email || "Loading…"}</h2>
            {r && <div className="row small muted" style={{ gap: 8 }}><StatusBadge status={r.status} /> {r.type === "NEW" ? "New request" : "Modify request"} · {fmtDate(r.created_at, true)}</div>}
          </div>
          {r && pending && (
            <>
              <button className="btn btn-danger btn-sm" title="Reject" onClick={() => { setMode("reject"); setMsg(null); }} disabled={busy}><X size={16} /> Reject</button>
              <button className="btn btn-seal btn-sm" title="Approve" onClick={approve} disabled={busy || mode === "reject"}><Check size={16} /> Approve</button>
            </>
          )}
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="drawer-body stack">
          {msg && <Notice type={msg.type}>{msg.text}</Notice>}
          {r && (
            <>
              {r.type === "MODIFY" ? (
                <>
                  <p className="small muted" style={{ margin: 0 }}>Certificate {`DIU-${String(r.previous?.cert_no).padStart(6, "0")}`}. Highlighted rows are the changes the student asked for. {pending && "You can adjust the final value before approving."}</p>
                  <div className="table-wrap compare">
                    <table>
                      <thead><tr><th>Field</th><th>Before</th><th>{pending ? "After (final)" : "After"}</th></tr></thead>
                      <tbody>
                        {FIELDS.map(([k, label]) => {
                          const changed = r.fields.includes(k);
                          return (
                            <tr key={k} style={changed ? { background: "var(--foil-soft)" } : undefined}>
                              <td>{label}</td>
                              <td className={changed ? "was" : ""}>{show(k, r.previous?.[k])}</td>
                              <td className={changed ? "now" : ""}>{editor(k)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div><div className="label">Student's reason</div><p style={{ margin: 0 }}>{r.reason}</p></div>
                </>
              ) : (
                <>
                  <p className="small muted" style={{ margin: 0 }}>Check these details against the student's official record. {pending && "Correct any value before approving."}</p>
                  <div className="table-wrap compare">
                    <table>
                      <thead><tr><th>Field</th><th>Submitted</th>{pending && <th>Final</th>}</tr></thead>
                      <tbody>
                        {FIELDS.map(([k, label]) => (
                          <tr key={k}><td>{label}</td><td>{show(k, r.data[k])}</td>{pending && <td>{editor(k)}</td>}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              {r.admin_note && <div><div className="label">Admin note</div><p style={{ margin: 0 }}>{r.admin_note}</p></div>}
              {pending && (
                <div className="field">
                  <label htmlFor="note">{mode === "reject" ? "Reason for rejecting (sent to the student)" : "Note (optional)"}</label>
                  <textarea id="note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
              )}
            </>
          )}
        </div>
        {r && pending && mode === "reject" && (
          <div className="drawer-foot">
            <button className="btn btn-danger" onClick={reject} disabled={busy}><X size={16} /> Confirm rejection</button>
            <button className="btn btn-quiet" onClick={() => setMode("review")} disabled={busy}>Cancel</button>
          </div>
        )}
      </aside>
    </>
  );
}
