import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useAdmin } from "../lib/AdminAuth.jsx";
import Logo from "../../components/Logo.jsx";
import Notice from "../../components/Notice.jsx";

export default function AdminLogin() {
  const { signIn, error } = useAdmin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await signIn(email, password);
    setBusy(false);
  };

  return (
    <main className="auth" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <form className="auth-card narrow form" onSubmit={submit} style={{ width: "100%" }}>
        <div className="row">
          <Logo height={44} />
          <div>
            <strong style={{ fontFamily: "var(--serif)", fontSize: "1.2rem" }}>Admin panel</strong>
            <div className="muted small">DIU CertChain</div>
          </div>
        </div>
        <h1 style={{ fontSize: "1.6rem", margin: 0 }}>Administrator sign in</h1>
        {error && <Notice type="error">{error}</Notice>}
        <div className="field">
          <label htmlFor="em">E-mail</label>
          <input id="em" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button className="btn btn-lg btn-block" disabled={busy || !email || !password}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="muted small row" style={{ gap: 6 }}>
          <ShieldAlert size={15} /> Restricted area. Every action is recorded in the audit log.
        </p>
      </form>
    </main>
  );
}
