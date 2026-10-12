import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api.js";
import { fmtDate } from "../../lib/format.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Notice from "../../components/Notice.jsx";

export default function Notifications() {
  const { refresh } = useAuth();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/student/notifications").then((d) => setItems(d.notifications)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const markAll = async () => { await api("/student/notifications/read", { method: "POST", body: {} }); await load(); refresh(); };
  const unread = items?.filter((n) => !n.is_read).length || 0;
  return (
    <>
      <div className="page-head">
        <div><h1>Notifications</h1><p>{unread ? `${unread} unread` : "You are all caught up."}</p></div>
        {unread > 0 && <button className="btn btn-quiet" onClick={markAll}>Mark all as read</button>}
      </div>
      {err && <Notice type="error">{err}</Notice>}
      <div className="panel" style={{ padding: 0 }}>
        {items === null ? <p className="empty">Loading…</p> : items.length === 0 ? <p className="empty">No notifications yet.</p> : items.map((n) => (
          <div key={n.id} className={`notif ${n.is_read ? "" : "unread"}`}>
            <span className="dot" />
            <div style={{ flex: 1 }}>
              <strong>{n.title}</strong>
              <div>{n.message}</div>
              <div className="small muted">{fmtDate(n.created_at, true)}{n.link && <> · <Link to={n.link}>Open</Link></>}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
