import { useState } from "react";
import { Link } from "react-router-dom";
import Seo from "../components/Seo.jsx";
import Notice from "../components/Notice.jsx";
import { supabase } from "../lib/supabase.js";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    setDone(true); // same message whether or not the account exists
  };
  return (
    <main id="main" className="auth">
      <Seo title="Reset password" path="/forgot-password" noindex />
      <div className="container">
        <form className="auth-card narrow form" onSubmit={submit}>
          <h1>Reset your password</h1>
          {done ? (
            <Notice type="ok">If an account exists for {email}, a reset link is on its way. Check your DIU inbox.</Notice>
          ) : (
            <>
              <div className="field">
                <label htmlFor="email">DIU e-mail</label>
                <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </div>
              <button className="btn btn-lg btn-block" disabled={busy || !email}>{busy ? "Sending…" : "Send reset link"}</button>
            </>
          )}
          <p className="auth-switch"><Link to="/login">Back to log in</Link></p>
        </form>
      </div>
    </main>
  );
}
