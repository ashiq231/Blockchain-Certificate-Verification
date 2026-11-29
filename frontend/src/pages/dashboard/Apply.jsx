import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { api } from "../../lib/api.js";
import { useDepartments } from "../../lib/useDepartments.js";
import { rules, fmtDate, majorText } from "../../lib/format.js";
import DepartmentFields from "../../components/DepartmentFields.jsx";
import Notice from "../../components/Notice.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

export default function Apply() {
  const { me, refresh } = useAuth();
  const { departments } = useDepartments();
  const p = me.profile;
  const [v, setV] = useState({
    full_name: p.fullName || "", student_id: p.studentId || "", department_code: p.departmentCode || "",
    major_type: p.majorType || "", major_area: p.majorArea || "", cgpa: "",
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = () => api("/student/requests").then((d) => setHistory(d.requests.filter((r) => r.type === "NEW"))).catch(() => {});
  useEffect(() => { loadHistory(); }, []);

  const pending = history.find((r) => r.status === "PENDING");
  const dept = (code) => departments.find((d) => d.code === code)?.name || code;

  if (me.certificate) {
    return (
      <>
        <div className="page-head"><div><h1>Apply</h1></div></div>
        <Notice type="ok" title={`Your certificate ${me.certificate.certificateId} has been issued`}>
          To correct a detail, use <Link to="/dashboard/issue">Issue / Report</Link>. <Link to="/dashboard/certificate">Open your certificate</Link>.
        </Notice>
      </>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (rules.fullName(v.full_name)) er.full_name = rules.fullName(v.full_name);
    if (rules.studentId(v.student_id)) er.student_id = rules.studentId(v.student_id);
    if (!v.department_code) er.department_code = "Select your department.";
    if (!v.major_type) er.major_type = "Choose Major or Non-Major.";
    if (v.major_type === "MAJOR" && !v.major_area.trim()) er.major_area = "Enter your major area.";
    if (rules.cgpa(v.cgpa)) er.cgpa = rules.cgpa(v.cgpa);
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true); setMsg(null);
    try {
      await api("/student/requests/new", { method: "POST", body: { ...v, cgpa: Number(v.cgpa), major_area: v.major_type === "MAJOR" ? v.major_area : "" } });
      setMsg({ type: "ok", text: "Application submitted. The registrar office will review it; you will get a notification." });
      await Promise.all([refresh(), loadHistory()]);
    } catch (e2) {
      setMsg({ type: "error", text: e2.message });
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Apply for your certificate</h1><p>Enter your details exactly as they appear on your university record.</p></div></div>
      {msg && <div style={{ marginBottom: 16 }}><Notice type={msg.type}>{msg.text}</Notice></div>}
      {pending ? (
        <div className="panel">
          <div className="panel-head"><h3>Your application</h3><StatusBadge status="PENDING" /></div>
          <dl className="facts">
            <dt>Submitted</dt><dd>{fmtDate(pending.created_at, true)}</dd>
            <dt>Full name</dt><dd>{pending.data.full_name}</dd>
            <dt>Student ID</dt><dd>{pending.data.student_id}</dd>
            <dt>Department</dt><dd>{dept(pending.data.department_code)}</dd>
            <dt>Major</dt><dd>{majorText(pending.data.major_type, pending.data.major_area)}</dd>
            <dt>CGPA</dt><dd className="num">{Number(pending.data.cgpa).toFixed(2)}</dd>
          </dl>
        </div>
      ) : (
        <form className="panel form" onSubmit={submit} noValidate>
          {history[0]?.status === "REJECTED" && (
            <Notice type="error" title="Your last application was rejected">Reason: {history[0].admin_note}. Correct the details and apply again.</Notice>
          )}
          <div className="field">
            <label htmlFor="full_name">Full name <span className="req">*</span></label>
            <input id="full_name" type="text" value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} aria-invalid={!!errors.full_name} />
            <div className={errors.full_name ? "field-error" : "hint"}>{errors.full_name || "Printed on the certificate exactly as written."}</div>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="student_id">Student ID <span className="req">*</span></label>
              <input id="student_id" type="text" value={v.student_id} onChange={(e) => setV({ ...v, student_id: e.target.value })} aria-invalid={!!errors.student_id} placeholder="221-15-1234" />
              {errors.student_id && <div className="field-error">{errors.student_id}</div>}
            </div>
            <div className="field">
              <label htmlFor="cgpa">CGPA <span className="req">*</span></label>
              <div className="input-affix">
                <input id="cgpa" type="text" inputMode="decimal" value={v.cgpa} onChange={(e) => setV({ ...v, cgpa: e.target.value })} aria-invalid={!!errors.cgpa} placeholder="3.75" />
                <span className="affix">out of 4.00</span>
              </div>
              {errors.cgpa && <div className="field-error">{errors.cgpa}</div>}
            </div>
          </div>
          <DepartmentFields departments={departments} value={v} onChange={(nv) => setV({ ...v, ...nv })} errors={errors} />
          <div><button className="btn btn-lg" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button></div>
        </form>
      )}
    </>
  );
}
