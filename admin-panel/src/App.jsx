import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import { LayoutDashboard, Inbox, FilePlus2, FilePen, SearchCheck, ShieldCheck, History, LogOut } from "lucide-react";
import { useAdmin } from "./lib/AdminAuth.jsx";
import { api } from "./lib/api.js";
import Logo from "./components/Logo.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Requests from "./pages/Requests.jsx";
import Resolution from "./pages/Resolution.jsx";
import Issuers from "./pages/Issuers.jsx";
import AuditLogs from "./pages/AuditLogs.jsx";

export default function App() {
  const { loading, admin } = useAdmin();
  if (loading) return <p className="container muted" style={{ padding: 40 }}>Loading…</p>;
  if (!admin) return <Routes><Route path="*" element={<Login />} /></Routes>;
  return <Shell />;
}

function Shell() {
  const { admin, signOut } = useAdmin();
  const [counts, setCounts] = useState({ pendingNew: 0, pendingModify: 0 });
  const refreshCounts = () => api("/admin/stats").then((s) => setCounts(s.requests)).catch(() => { });
  useEffect(() => { refreshCounts(); }, []);

  return (
    <>
      <header className="admin-top">
        <div className="container">
          <Logo height={34} />
          <strong>DIU CertChain · Admin panel</strong>
          <span className="who">{admin.email}</span>
          <button className="btn btn-quiet btn-sm" onClick={signOut}><LogOut size={15} /> Sign out</button>
        </div>
      </header>
      <div className="admin-shell">
        <main id="main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/requests/new" element={<Requests type="NEW" onChange={refreshCounts} />} />
            <Route path="/requests/modify" element={<Requests type="MODIFY" onChange={refreshCounts} />} />
            <Route path="/resolution" element={<Resolution />} />
            <Route path="/issuers" element={<Issuers />} />
            <Route path="/audit-logs" element={<AuditLogs />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <nav className="admin-side" aria-label="Admin">
          <NavLink to="/" end><LayoutDashboard size={18} /> Dashboard</NavLink>
          <div className="group"><Inbox size={18} /> Requested</div>
          <div className="sub">
            <NavLink to="/requests/new"><FilePlus2 size={17} /> New requests {counts.pendingNew > 0 && <span className="count">{counts.pendingNew}</span>}</NavLink>
            <NavLink to="/requests/modify"><FilePen size={17} /> Modify requests {counts.pendingModify > 0 && <span className="count">{counts.pendingModify}</span>}</NavLink>
          </div>
          <NavLink to="/resolution"><SearchCheck size={18} /> Resolution</NavLink>
          <NavLink to="/issuers"><ShieldCheck size={18} /> Issuers</NavLink>
          <NavLink to="/audit-logs"><History size={18} /> Audit trail</NavLink>
        </nav>
      </div>
    </>
  );
}
