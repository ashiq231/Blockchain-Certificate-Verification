import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Seo from "../components/Seo.jsx";
import Notice from "../components/Notice.jsx";
import DepartmentFields from "../components/DepartmentFields.jsx";
import { supabase } from "../lib/supabase.js";
import { useDepartments } from "../lib/useDepartments.js";
import { rules } from "../lib/format.js";

const EMPTY = { full_name: "", email: "", student_id: "", department_code: "", major_type: "", major_area: "", password: "", confirm: "", agree: false };

export default function Register() {
  const nav = useNavigate();
  const { departments, allowedDomains, error: deptErr } = useDepartments();
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const validate = () => {
    const e = {};
    const domain = v.email.trim().toLowerCase().split("@")[1];
    if (rules.fullName(v.full_name)) e.full_name = rules.fullName(v.full_name);
    if (!/^[^@\s]+@[^@\s]+$/.test(v.email.trim())) e.email = "Enter your e-mail address.";
    else if (!allowedDomains.includes(domain)) e.email = `Use your DIU e-mail ending in @${allowedDomains.join(" or @")}.`;
    if (rules.studentId(v.student_id)) e.student_id = rules.studentId(v.student_id);
    if (!v.department_code) e.department_code = "Select your department.";
    if (!v.major_type) e.major_type = "Choose Major or Non-Major.";
    if (v.major_type === "MAJOR" && !v.major_area.trim()) e.major_area = "Enter your major area.";
    if (rules.password(v.password)) e.password = rules.password(v.password);
    if (v.confirm !== v.password) e.confirm = "Passwords do not match.";
    if (!v.agree) e.agree = "Accept the terms to continue.";
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.auth.signUp({
      email: v.email.trim().toLowerCase(),
      password: v.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
        data: {
          full_name: v.full_name.trim().replace(/\s+/g, " "),
          student_id: v.student_id.trim(),
          department_code: v.department_code,
          major_type: v.major_type,
          major_area: v.major_type === "MAJOR" ? v.major_area.trim() : "",
        },
      },
    });
    setBusy(false);
    if (error) {
      const m = /database error|saving new user/i.test(error.message)
        ? "Registration is only open to DIU e-mail addresses."
        : /already/i.test(error.message) ? "An account with this e-mail already exists. Log in instead." : error.message;
      return setMsg({ type: "error", text: m });
    }
    if (data.session) return nav("/dashboard", { replace: true });
    setMsg({ type: "ok", text: `We sent a confirmation link to ${v.email.trim()}. Open it to activate your account, then log in.` });
    setV(EMPTY);
  };

  return (
    <main id="main" className="auth">
      <Seo title="Create an account" path="/register" description="Register for DIU CertChain with your Daffodil International University e-mail." />
      <div className="container">
        <form className="auth-card form" onSubmit={submit} noValidate>
          <div>
            <h1>Create your account</h1>
            <p className="muted" style={{ margin: 0 }}>Only Daffodil International University e-mail addresses can register.</p>
          </div>
          {deptErr && <Notice type="error">Could not load departments: {deptErr}</Notice>}
          {msg && <Notice type={msg.type}>{msg.text}</Notice>}

          <div className="field">
            <label htmlFor="full_name">Full name <span className="req">*</span></label>
            <input id="full_name" type="text" autoComplete="name" value={v.full_name} onChange={set("full_name")} aria-invalid={!!errors.full_name} placeholder="As on your university records" />
            {errors.full_name && <div className="field-error">{errors.full_name}</div>}
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="email">DIU e-mail <span className="req">*</span></label>
              <input id="email" type="email" autoComplete="email" value={v.email} onChange={set("email")} aria-invalid={!!errors.email} placeholder={`name.id@${allowedDomains[0]}`} />
              {errors.email && <div className="field-error">{errors.email}</div>}
            </div>
            <div className="field">
              <label htmlFor="student_id">Student ID <span className="req">*</span></label>
              <input id="student_id" type="text" inputMode="numeric" value={v.student_id} onChange={set("student_id")} aria-invalid={!!errors.student_id} placeholder="221-15-1234" />
              {errors.student_id && <div className="field-error">{errors.student_id}</div>}
            </div>
          </div>
          <DepartmentFields departments={departments} value={v} onChange={(nv) => setV({ ...v, ...nv })} errors={errors} />
          <div className="form-row">
            <div className="field">
              <label htmlFor="password">Password <span className="req">*</span></label>
              <input id="password" type="password" autoComplete="new-password" value={v.password} onChange={set("password")} aria-invalid={!!errors.password} />
              <div className={errors.password ? "field-error" : "hint"}>{errors.password || "At least 8 characters with letters and a number."}</div>
            </div>
            <div className="field">
              <label htmlFor="confirm">Confirm password <span className="req">*</span></label>
              <input id="confirm" type="password" autoComplete="new-password" value={v.confirm} onChange={set("confirm")} aria-invalid={!!errors.confirm} />
              {errors.confirm && <div className="field-error">{errors.confirm}</div>}
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={v.agree} onChange={set("agree")} />
            <span>I agree to the <Link to="/terms" target="_blank">terms and conditions</Link> and the <Link to="/privacy" target="_blank">privacy policy</Link>.</span>
          </label>
          {errors.agree && <div className="field-error">{errors.agree}</div>}
          <button className="btn btn-lg btn-block" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
          <p className="auth-switch">Already registered? <Link to="/login">Log in</Link></p>
        </form>
      </div>
    </main>
  );
}
