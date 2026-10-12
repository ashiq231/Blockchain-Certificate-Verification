import { Link, NavLink } from "react-router-dom";
import { Bell, LayoutDashboard } from "lucide-react";
import Logo from "./Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Header() {
  const { user, me } = useAuth();
  return (
    <header className="site-header">
      <a className="skip" href="#main">Skip to content</a>
      <div className="container">
        <Link to="/" className="brand" aria-label="DIU CertChain home">
          <Logo />
          <span className="brand-text">
            <strong>DIU CertChain</strong>
            <span>Daffodil International University</span>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/verify">Verify certificate</NavLink>
          <NavLink to="/contact">Contact</NavLink>
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <Link className="icon-btn" to="/dashboard/notifications" aria-label="Notifications">
                <Bell size={19} />
                {me?.unreadNotifications > 0 && <span className="dot-count">{me.unreadNotifications}</span>}
              </Link>
              <Link className="btn btn-sm" to="/dashboard"><LayoutDashboard size={16} /> Dashboard</Link>
            </>
          ) : (
            <>
              <Link className="btn btn-quiet btn-sm" to="/login">Log in</Link>
              <Link className="btn btn-sm" to="/register">Register</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
