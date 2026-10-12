export default function Notice({ type = "info", title, children }) {
  const cls = { ok: "notice-ok", error: "notice-error", warn: "notice-warn" }[type] || "";
  return (
    <div className={`notice ${cls}`} role={type === "error" ? "alert" : "status"}>
      {title && <strong>{title}</strong>}
      {children}
    </div>
  );
}
