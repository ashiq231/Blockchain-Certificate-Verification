import { NavLink, Outlet } from "react-router-dom";
import { Home, FilePlus2, FilePen, Award, Bell, UserRound, Settings } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Notice from "../../components/Notice.jsx";
import Seo from "../../components/Seo.jsx";

export default function DashboardLayout() {
  const { me, meError } = useAuth();
  const unread = me?.unreadNotifications || 0;
  return (
    <main id="main" className="container dash">
      <Seo title="Dashboard" noindex />
      <nav className="side-nav" aria-label="Dashboard">
        <NavLink to="/dashboard" end><Home size={18} /> Home</NavLink>
        <NavLink to="/dashboard/apply"><FilePlus2 size={18} /> Apply</NavLink>
        <NavLink to="/dashboard/issue"><FilePen size={18} /> Issue / Report</NavLink>
        <NavLink to="/dashboard/certificate"><Award size={18} /> Certificate</NavLink>
        <div className="sep" />
        <NavLink to="/dashboard/notifications"><Bell size={18} /> Notifications {unread > 0 && <span className="count">{unread}</span>}</NavLink>
        <NavLink to="/dashboard/profile"><UserRound size={18} /> Profile</NavLink>
        <NavLink to="/dashboard/settings"><Settings size={18} /> Settings</NavLink>
      </nav>
      <div>
        {meError && !me ? (
          <Notice type="error" title="Your account could not be loaded">{meError}</Notice>
        ) : !me ? (
          <p className="muted">Loading your account…</p>
        ) : (
          <Outlet />
        )}
      </div>
    </main>
  );
}
