import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { api } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = loading
  const [me, setMe] = useState(null);
  const [meError, setMeError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const data = await api("/student/me");
      setMe(data);
      setMeError("");
      return data;
    } catch (e) {
      setMe(null);
      setMeError(e.message);
      return null;
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) refresh();
    else if (session === null) setMe(null);
  }, [session?.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const signOut = async () => {
    await supabase.auth.signOut();
    setMe(null);
  };

  return (
    <AuthContext.Provider value={{ session, user: session?.user || null, me, meError, refresh, signOut, loading: session === undefined }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
