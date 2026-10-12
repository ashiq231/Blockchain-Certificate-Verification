import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { supabase } from "../../lib/supabase.js";
import { rules } from "../../lib/format.js";
import Notice from "../../components/Notice.jsx";

export default function Settings() {
  const { dark, setPref } = useTheme();
  const { signOut } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState(null);

  const changePw = async (e) => {
    e.preventDefault();
    if (rules.password(pw)) return setMsg({ type: "error", text: rules.password(pw) });
    const { error } = await supabase.auth.updateUser({ password: pw });
    setMsg(error ? { type: "error", text: error.message } : { type: "ok", text: "Password changed." });
    if (!error) setPw("");
  };

  return (
    <>
      <div className="page-head"><div><h1>Settings</h1></div></div>
      <div className="panel">
        <div className="setting">
          <div><strong>Dark theme</strong><div className="muted small">Use a dark colour scheme on this device.</div></div>
          <label className="switch">
            <input type="checkbox" role="switch" aria-label="Dark theme" checked={dark} onChange={(e) => setPref(e.target.checked ? "dark" : "light")} />
            <span className="track" />
          </label>
        </div>
        <div className="setting">
          <div><strong>Policies</strong><div className="muted small">How your data is used and the rules of the service.</div></div>
          <div className="row"><Link to="/privacy">Privacy policy</Link><Link to="/terms">Terms and conditions</Link></div>
        </div>
        <form className="setting" onSubmit={changePw}>
          <div style={{ flex: 1 }}>
            <strong>Change password</strong>
            <div className="row" style={{ marginTop: 8 }}>
              <label htmlFor="npw" className="sr-only">New password</label>
              <input id="npw" type="password" autoComplete="new-password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} style={{ maxWidth: 280 }} />
              <button className="btn btn-quiet" disabled={!pw}>Update password</button>
            </div>
            {msg && <div style={{ marginTop: 10 }}><Notice type={msg.type}>{msg.text}</Notice></div>}
          </div>
        </form>
        <div className="setting">
          <div><strong>Sign out</strong><div className="muted small">End your session on this device.</div></div>
          <button className="btn btn-danger" onClick={async () => { await signOut(); nav("/", { replace: true }); }}>Sign out</button>
        </div>
      </div>
    </>
  );
}
