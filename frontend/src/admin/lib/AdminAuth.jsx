import { createContext, useContext, useEffect, useState } from "react";
import { adminSupabase } from "./adminSupabase.js";
import { api } from "./adminApi.js";

const Ctx = createContext(null);

export function AdminAuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, admin: null, error: "" });

  const check = async () => {
    const { data } = await adminSupabase.auth.getSession();
    if (!data.session) return setState({ loading: false, admin: null, error: "" });
    try {
      const admin = await api("/admin/me");
      setState({ loading: false, admin, error: "" });
    } catch (e) {
      await adminSupabase.auth.signOut();
      setState({ loading: false, admin: null, error: e.status === 403 ? "This account is not an administrator." : e.message });
    }
  };

  useEffect(() => {
    check();
    const { data: sub } = adminSupabase.auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_OUT") setState((s) => ({ ...s, admin: null }));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn = async (email, password) => {
    const { error } = await adminSupabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      setState({ loading: false, admin: null, error: "Incorrect e-mail or password." });
      return false;
    }
    await check();
    return true;
  };

  const signOut = async () => {
    await adminSupabase.auth.signOut();
    setState({ loading: false, admin: null, error: "" });
  };

  return <Ctx.Provider value={{ ...state, signIn, signOut }}>{children}</Ctx.Provider>;
}

export const useAdmin = () => useContext(Ctx);
