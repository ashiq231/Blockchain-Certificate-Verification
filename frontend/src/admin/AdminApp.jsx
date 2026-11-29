import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import {
  LayoutDashboard,
  Inbox,
  FilePlus2,
  FilePen,
  SearchCheck,
  ShieldCheck,
  History,
  LogOut,
} from "lucide-react";
import { useAdmin } from "./lib/AdminAuth.jsx";
import { api } from "./lib/adminApi.js";
import Logo from "../components/Logo.jsx";
import AdminLogin from "./pages/AdminLogin.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminRequests from "./pages/AdminRequests.jsx";
import AdminResolution from "./pages/AdminResolution.jsx";
import AdminIssuers from "./pages/AdminIssuers.jsx";
import AdminAuditLogs from "./pages/AdminAuditLogs.jsx";

export default function AdminApp() {
  const { loading, admin } = useAdmin();

  if (loading) {
    return <p className="container muted" style={{ padding: 40 }}>Loading…</p>;
  }

  if (!admin) {
    return (
      <Routes>
        <Route path="*" element={<AdminLogin />} />
      </Routes>
    );
  }

  return <Shell />;
}

function Shell() {
  const { admin, signOut } = useAdmin();
  const [counts, setCounts] = useState({ pendingNew: 0, pendingModify: 0 });

  const refreshCounts = () =>
    api("/admin/stats")
      .then((s) => setCounts(s.requests || { pendingNew: 0, pendingModify: 0 }))
      .catch(() => {});

  useEffect(() => {
    refreshCounts();
  }, []);

  return (
    <>
      <header className="admin-top">
        <div className="container">
          <Logo height={34} />
          <strong>DIU CertChain · Admin panel</strong>
          <span className="who">{admin.email}</span>
          <button className="btn btn-quiet btn-sm" onClick={signOut}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </header>
      <div className="admin-shell">
        <main id="main">
          <Routes>
            <Route index element={<AdminDashboard />} />
            <Route path="requests/new" element={<AdminRequests type="NEW" onChange={refreshCounts} />} />
            <Route path="requests/modify" element={<AdminRequests type="MODIFY" onChange={refreshCounts} />} />
            <Route path="resolution" element={<AdminResolution />} />
            <Route path="issuers" element={<AdminIssuers />} />
            <Route path="audit-logs" element={<AdminAuditLogs />} />
            <Route path="*" element={<Navigate to="/superadmin" replace />} />
          </Routes>
        </main>
        <nav className="admin-side" aria-label="Admin">
          <NavLink to="/superadmin" end>
            <LayoutDashboard size={18} /> Dashboard
          </NavLink>
          <div className="group">
            <Inbox size={18} /> Requested
          </div>
          <div className="sub">
            <NavLink to="/superadmin/requests/new">
              <FilePlus2 size={17} /> New requests{" "}
              {counts.pendingNew > 0 && <span className="count">{counts.pendingNew}</span>}
            </NavLink>
            <NavLink to="/superadmin/requests/modify">
              <FilePen size={17} /> Modify requests{" "}
              {counts.pendingModify > 0 && <span className="count">{counts.pendingModify}</span>}
            </NavLink>
          </div>
          <NavLink to="/superadmin/resolution">
            <SearchCheck size={18} /> Resolution
          </NavLink>
          <NavLink to="/superadmin/issuers">
            <ShieldCheck size={18} /> Issuers
          </NavLink>
          <NavLink to="/superadmin/audit-logs">
            <History size={18} /> Audit trail
          </NavLink>
        </nav>
      </div>
    </>
  );
}
