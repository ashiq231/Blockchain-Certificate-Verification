import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Seo from "../components/Seo.jsx";
import Notice from "../components/Notice.jsx";
import { supabase } from "../lib/supabase.js";
import { rules } from "../lib/format.js";

export default function ResetPassword() {
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (rules.password(pw)) return setErr(rules.password(pw));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr("This reset link has expired. Request a new one.");
    await supabase.auth.signOut();
    nav("/login?reset=1", { replace: true });
  };
  return (
    <main id="main" className="auth">
      <Seo title="Choose a new password" path="/reset-password" noindex />
      <div className="container">
        <form className="auth-card narrow form" onSubmit={submit}>
          <h1>Choose a new password</h1>
          {err && <Notice type="error">{err}</Notice>}
          <div className="field">
            <label htmlFor="pw">New password</label>
            <input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <div className="hint">At least 8 characters with letters and a number.</div>
          </div>
          <button className="btn btn-lg btn-block" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
        </form>
      </div>
    </main>
  );
}
