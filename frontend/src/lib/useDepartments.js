import { useEffect, useState } from "react";
import { api } from "./api.js";

let cached = null;

export function useDepartments() {
  const [state, setState] = useState(cached || { departments: [], allowedDomains: ["diu.edu.bd"], loading: true, error: "" });
  useEffect(() => {
    if (cached) return;
    api("/public/departments", { auth: false })
      .then((d) => { cached = { ...d, loading: false, error: "" }; setState(cached); })
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  }, []);
  return state;
}
