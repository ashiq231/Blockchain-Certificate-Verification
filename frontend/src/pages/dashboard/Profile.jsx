import { useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useDepartments } from "../../lib/useDepartments.js";
import { api } from "../../lib/api.js";
import { fmtDate, majorText, rules } from "../../lib/format.js";
import DepartmentFields from "../../components/DepartmentFields.jsx";
import Notice from "../../components/Notice.jsx";

export default function Profile() {
  const { me, refresh } = useAuth();
  const { departments } = useDepartments();
  const p = me.profile;
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState({ full_name: p.fullName || "", student_id: p.studentId || "", department_code: p.departmentCode || "", major_type: p.majorType || "", major_area: p.majorArea || "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const dept = departments.find((d) => d.code === p.departmentCode);
  const locked = !!me.certificate;

  const save = async (e) => {
    e.preventDefault();
    const er = rules.fullName(v.full_name) || rules.studentId(v.student_id) || (!v.department_code && "Select your department.") || (!v.major_type && "Choose Major or Non-Major.") || (v.major_type === "MAJOR" && !v.major_area.trim() && "Enter your major area.");
    if (er) return setMsg({ type: "error", text: er });
    setBusy(true);
    try {
      await api("/student/me", { method: "PUT", body: { ...v, major_area: v.major_type === "MAJOR" ? v.major_area : "" } });
      await refresh();
      setEdit(false); setMsg({ type: "ok", text: "Profile saved." });
    } catch (e2) { setMsg({ type: "error", text: e2.message }); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Profile</h1></div></div>
      {msg && <div style={{ marginBottom: 16 }}><Notice type={msg.type}>{msg.text}</Notice></div>}
      <div className="panel">
        <div className="profile-head" style={{ marginBottom: 20 }}>
          <div className="avatar" aria-hidden="true">{(p.fullName || p.username).charAt(0).toUpperCase()}</div>
          <div>
            <h2 style={{ margin: 0 }}>{p.username}</h2>
            <div className="muted">{p.email}</div>
          </div>
        </div>
        {edit ? (
          <form className="form" onSubmit={save}>
            <div className="form-row">
              <div className="field"><label htmlFor="pn">Full name</label><input id="pn" value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} /></div>
              <div className="field"><label htmlFor="ps">Student ID</label><input id="ps" value={v.student_id} onChange={(e) => setV({ ...v, student_id: e.target.value })} /></div>
            </div>
            <DepartmentFields departments={departments} value={v} onChange={(nv) => setV({ ...v, ...nv })} />
            <div className="row"><button className="btn" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button><button type="button" className="btn btn-quiet" onClick={() => setEdit(false)}>Cancel</button></div>
          </form>
        ) : (
          <>
            <dl className="facts">
              <dt>Username</dt><dd>{p.username}</dd>
              <dt>E-mail</dt><dd>{p.email}</dd>
              <dt>Full name</dt><dd>{p.fullName || "—"}</dd>
              <dt>Student ID</dt><dd>{p.studentId || "—"}</dd>
              <dt>Department</dt><dd>{dept?.name || p.departmentCode || "—"}</dd>
              <dt>Major</dt><dd>{majorText(p.majorType, p.majorArea)}</dd>
              <dt>Member since</dt><dd>{fmtDate(p.createdAt)}</dd>
            </dl>
            <div style={{ marginTop: 16 }}>
              {locked
                ? <p className="muted small">Your certificate has been issued, so these details can only change through Issue / Report.</p>
                : <button className="btn btn-quiet" onClick={() => setEdit(true)}>Edit profile</button>}
            </div>
          </>
        )}
      </div>
    </>
  );
}
