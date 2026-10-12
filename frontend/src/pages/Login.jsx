import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Seo from "../components/Seo.jsx";
import Notice from "../components/Notice.jsx";
import { supabase } from "../lib/supabase.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const nav = useNavigate();
  const [qs] = useSearchParams();
  const { session } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const next = qs.get("next")?.startsWith("/dashboard") ? qs.get("next") : "/dashboard";

  useEffect(() => { if (session) nav(next, { replace: true }); }, [session]); // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) {
      setErr(/confirm/i.test(error.message) ? "Confirm your e-mail first — open the link we sent to your DIU inbox." : "The e-mail or password is incorrect.");
      return;
    }
    nav(next, { replace: true });
  };

  return (
    <main id="main" className="auth">
      <Seo title="Log in" path="/login" description="Log in to DIU CertChain with your DIU e-mail." />
      <div className="container">
        <form className="auth-card narrow form" onSubmit={submit} noValidate>
          <div>
            <h1>Log in</h1>
            <p className="muted" style={{ margin: 0 }}>Use the DIU e-mail you registered with.</p>
          </div>
          {qs.get("confirmed") && <Notice type="ok">Your e-mail is confirmed. You can log in now.</Notice>}
          {qs.get("reset") && <Notice type="ok">Password changed. Log in with your new password.</Notice>}
          {err && <Notice type="error">{err}</Notice>}
          <div className="field">
            <label htmlFor="email">DIU e-mail</label>
            <input id="email" type="email" autoComplete="email" placeholder="name.id@diu.edu.bd" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <div className="hint"><Link to="/forgot-password">Forgot your password?</Link></div>
          </div>
          <button className="btn btn-lg btn-block" disabled={busy || !email || !password}>{busy ? "Logging in…" : "Log in"}</button>
          <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
        </form>
      </div>
    </main>
  );
}
