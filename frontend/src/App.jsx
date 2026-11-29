import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import Verify from "./pages/Verify.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import { Privacy, Terms, Contact, NotFound } from "./pages/Legal.jsx";
import DashboardLayout from "./pages/dashboard/DashboardLayout.jsx";
import Overview from "./pages/dashboard/Overview.jsx";
import Apply from "./pages/dashboard/Apply.jsx";
import Issue from "./pages/dashboard/Issue.jsx";
import Certificate from "./pages/dashboard/Certificate.jsx";
import Notifications from "./pages/dashboard/Notifications.jsx";
import Profile from "./pages/dashboard/Profile.jsx";
import Settings from "./pages/dashboard/Settings.jsx";
import { AdminAuthProvider } from "./admin/lib/AdminAuth.jsx";
import AdminApp from "./admin/AdminApp.jsx";

export default function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/superadmin") || location.pathname.startsWith("/admin");

  return (
    <>
      {!isAdmin && <Header />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/verify/:id" element={<Verify />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          <Route index element={<Overview />} />
          <Route path="apply" element={<Apply />} />
          <Route path="issue" element={<Issue />} />
          <Route path="certificate" element={<Certificate />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="/admin" element={<Navigate to="/superadmin" replace />} />
        <Route path="/admin/*" element={<Navigate to="/superadmin" replace />} />
        <Route
          path="/superadmin/*"
          element={
            <AdminAuthProvider>
              <AdminApp />
            </AdminAuthProvider>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {!isAdmin && <Footer />}
    </>
  );
}
