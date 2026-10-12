import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useDepartments } from "../../lib/useDepartments.js";
import { rules, fmtDate, majorText } from "../../lib/format.js";
import Notice from "../../components/Notice.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

const TYPES = [
  { key: "name", label: "Name" },
  { key: "department", label: "Department" },
  { key: "major", label: "Major / Non-Major" },
  { key: "cgpa", label: "CGPA" },
];
const FIELD_LABEL = { full_name: "Name", department_code: "Department", major_type: "Major / Non-Major", major_area: "Major area", cgpa: "CGPA" };

export default function Issue() {
  const { refresh } = useAuth();
  const { departments } = useDepartments();
  const [cert, setCert] = useState(undefined);
  const [state, setState] = useState({});
  const [requests, setRequests] = useState([]);
  const [active, setActive] = useState("name");
  const [draft, setDraft] = useState({});
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [c, r] = await Promise.all([api("/student/certificate"), api("/student/requests")]);
    setCert(c.certificate); setState(c);
    setRequests(r.requests.filter((x) => x.type === "MODIFY"));
  };
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  const deptName = (code) => departments.find((d) => d.code === code)?.name || code;
  const pending = requests.find((r) => r.status === "PENDING");

  if (cert === undefined) return <p className="muted">{err || "Loading…"}</p>;
  if (!cert) {
    return (
      <>
        <div className="page-head"><div><h1>Issue / Report</h1></div></div>
        <Notice type="warn" title={state.hidden ? "Your certificate is not available right now" : "No certificate yet"}>
          {state.hidden ? "Contact the registrar office." : <>You can report an issue after your certificate is issued. <Link to="/dashboard/apply">Apply first</Link>.</>}
        </Notice>
      </>
    );
  }

  const current = { full_name: cert.fullName, department_code: cert.departmentCode, major_type: cert.majorType, major_area: cert.majorArea || "", cgpa: cert.cgpa };
  const changed = {
    name: draft.full_name !== undefined && draft.full_name.trim() !== current.full_name,
    department: draft.department_code !== undefined && draft.department_code !== current.department_code,
    major: (draft.major_type !== undefined && draft.major_type !== current.major_type) || (draft.major_area !== undefined && draft.major_area.trim() !== current.major_area),
    cgpa: draft.cgpa !== undefined && draft.cgpa !== "" && Number(draft.cgpa).toFixed(2) !== current.cgpa,
  };
  const anyChange = Object.values(changed).some(Boolean);
  const set = (k, v) => { setDraft({ ...draft, [k]: v }); setMsg(null); };

  const submit = async () => {
    setMsg(null);
    const changes = {};
    if (changed.name) {
      if (rules.fullName(draft.full_name)) return setMsg({ type: "error", text: rules.fullName(draft.full_name) });
      changes.full_name = draft.full_name.trim();
    }
    if (changed.department) changes.department_code = draft.department_code;
    if (changed.major) {
      const mt = draft.major_type ?? current.major_type;
      const ma = (draft.major_area ?? current.major_area).trim();
      if (mt === "MAJOR" && !ma) return setMsg({ type: "error", text: "Enter the correct major area." });
      changes.major_type = mt;
      changes.major_area = mt === "MAJOR" ? ma : "";
    }
    if (changed.cgpa) {
      if (rules.cgpa(draft.cgpa)) return setMsg({ type: "error", text: rules.cgpa(draft.cgpa) });
      changes.cgpa = Number(draft.cgpa);
    }
    if (reason.trim().length < 10) return setMsg({ type: "error", text: "Explain the issue in at least 10 characters." });
    setBusy(true);
    try {
      await api("/student/requests/modify", { method: "POST", body: { changes, reason: reason.trim() } });
      setDraft({}); setReason("");
      setMsg({ type: "ok", text: "Correction request submitted. Your certificate changes only after the registrar office approves it." });
      await Promise.all([load(), refresh()]);
    } catch (e) { setMsg({ type: "error", text: e.message }); } finally { setBusy(false); }
  };

  const majorType = draft.major_type ?? current.major_type;
  const dept = departments.find((d) => d.code === (draft.department_code ?? current.department_code));

  return (
    <>
      <div className="page-head">
        <div><h1>Issue / Report</h1><p>Request a correction to {cert.certificateId}. Choose what is wrong on the left.</p></div>
      </div>
      {msg && <div style={{ marginBottom: 16 }}><Notice type={msg.type}>{msg.text}</Notice></div>}

      {pending ? (
        <div className="panel">
          <div className="panel-head"><h3>Correction under review</h3><StatusBadge status="PENDING" /></div>
          <ChangeTable r={pending} deptName={deptName} />
          <p className="muted small" style={{ marginTop: 12 }}>Submitted {fmtDate(pending.created_at, true)}. You can send another request after this one is reviewed.</p>
        </div>
      ) : (
        <div className="issue-layout">
          <div className="issue-types" role="tablist" aria-label="What is wrong">
            {TYPES.map((t) => (
              <button key={t.key} role="tab" aria-current={active === t.key} onClick={() => setActive(t.key)}>
                {t.label} {changed[t.key] && <span className="changed" aria-label="changed" />}
              </button>
            ))}
          </div>
          <div className="issue-body form">
            {active === "name" && (
              <>
                <div className="field"><label htmlFor="cur-name">Existing name</label><input id="cur-name" readOnly value={current.full_name} /></div>
                <div className="field">
                  <label htmlFor="new-name">New name</label>
                  <input id="new-name" type="text" value={draft.full_name ?? ""} placeholder="Correct spelling as on your records" onChange={(e) => set("full_name", e.target.value)} />
                </div>
              </>
            )}
            {active === "department" && (
              <>
                <div className="field"><label htmlFor="cur-dept">Existing department</label><input id="cur-dept" readOnly value={cert.department} /></div>
                <div className="field">
                  <label htmlFor="new-dept">New department</label>
                  <select id="new-dept" value={draft.department_code ?? ""} onChange={(e) => setDraft({ ...draft, department_code: e.target.value || undefined, major_area: draft.major_area })}>
                    <option value="">Keep {cert.department}</option>
                    {departments.filter((d) => d.code !== current.department_code).map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
                  </select>
                </div>
              </>
            )}
            {active === "major" && (
              <>
                <div className="field"><label htmlFor="cur-major">Existing</label><input id="cur-major" readOnly value={majorText(current.major_type, current.major_area)} /></div>
                <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="label">New value</legend>
                  <div className="choice-group">
                    <label className="choice"><input type="radio" name="mt" checked={majorType === "MAJOR"} onChange={() => set("major_type", "MAJOR")} /> Major</label>
                    <label className="choice"><input type="radio" name="mt" checked={majorType === "NON_MAJOR"} onChange={() => setDraft({ ...draft, major_type: "NON_MAJOR", major_area: "" })} /> Non-Major</label>
                  </div>
                </fieldset>
                {majorType === "MAJOR" && (
                  <div className="field">
                    <label htmlFor="new-area">Major area</label>
                    {dept?.majors?.length ? (
                      <select id="new-area" value={draft.major_area ?? current.major_area} onChange={(e) => set("major_area", e.target.value)}>
                        <option value="">Select</option>{dept.majors.map((m) => <option key={m}>{m}</option>)}
                      </select>
                    ) : (
                      <input id="new-area" type="text" value={draft.major_area ?? current.major_area} onChange={(e) => set("major_area", e.target.value)} />
                    )}
                  </div>
                )}
              </>
            )}
            {active === "cgpa" && (
              <>
                <div className="field"><label htmlFor="cur-cgpa">Existing CGPA</label><input id="cur-cgpa" readOnly value={`${current.cgpa} / 4.00`} /></div>
                <div className="field">
                  <label htmlFor="new-cgpa">New CGPA</label>
                  <div className="input-affix"><input id="new-cgpa" type="text" inputMode="decimal" value={draft.cgpa ?? ""} placeholder="3.80" onChange={(e) => set("cgpa", e.target.value)} /><span className="affix">out of 4.00</span></div>
                </div>
              </>
            )}

            <div className="field" style={{ borderTop: "1px solid var(--line)", paddingTop: 18 }}>
              <label htmlFor="reason">Why does this need to change? <span className="req">*</span></label>
              <textarea id="reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. My name is misspelled; my transcript shows CGPA 3.80." />
            </div>
            <div className="row">
              <button className="btn btn-lg" onClick={submit} disabled={busy || !anyChange}>{busy ? "Submitting…" : "Submit correction request"}</button>
              <span className="muted small">{anyChange ? `Changing: ${TYPES.filter((t) => changed[t.key]).map((t) => t.label).join(", ")}` : "No changes yet"}</span>
            </div>
          </div>
        </div>
      )}

      {requests.filter((r) => r.status !== "PENDING").length > 0 && (
        <div className="panel" style={{ marginTop: 22 }}>
          <h3>Previous correction requests</h3>
          {requests.filter((r) => r.status !== "PENDING").map((r) => (
            <div key={r.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 14, marginTop: 14 }}>
              <div className="row"><StatusBadge status={r.status} /><span className="muted small">{fmtDate(r.created_at, true)}</span></div>
              <ChangeTable r={r} deptName={deptName} />
              {r.admin_note && <p className="small" style={{ marginTop: 8 }}>Registrar note: {r.admin_note}</p>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function ChangeTable({ r, deptName }) {
  const fmt = (f, v) => (f === "department_code" ? deptName(v) : f === "cgpa" ? Number(v).toFixed(2) : f === "major_type" ? (v === "MAJOR" ? "Major" : "Non-Major") : v || "—");
  return (
    <div className="table-wrap" style={{ marginTop: 10 }}>
      <table>
        <thead><tr><th>Field</th><th>Existing</th><th>Requested</th></tr></thead>
        <tbody>
          {r.fields.map((f) => (
            <tr key={f}><td>{FIELD_LABEL[f] || f}</td><td>{fmt(f, r.previous?.[f])}</td><td><strong>{fmt(f, r.data?.[f])}</strong></td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
