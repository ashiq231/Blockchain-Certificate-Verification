import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext(null);

function systemDark() {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

export function ThemeProvider({ children }) {
  const [pref, setPref] = useState(() => {
    try { return localStorage.getItem("theme") || "system"; } catch { return "system"; }
  });
  const dark = pref === "dark" || (pref === "system" && systemDark());
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("theme", pref); } catch { /* ignore */ }
  }, [pref, dark]);
  return <ThemeContext.Provider value={{ pref, setPref, dark }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
