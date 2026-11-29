import { useEffect, useState } from "react";
import { Search, X, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { api } from "../lib/adminApi.js";
import { certLabel, fmtDate } from "../../lib/format.js";
import Notice from "../../components/Notice.jsx";

const ACTIONS = [
  ["ALL", "All actions"],
  ["REQUEST_NEW", "Application submitted"],
  ["REQUEST_MODIFY", "Correction requested"],
  ["REQUEST_APPROVED", "Approved & issued"],
  ["REQUEST_REJECTED", "Rejected"],
  ["CERT_SHOWN", "Shown to student"],
  ["CERT_HIDDEN", "Hidden from student"],
  ["CERT_REVOKED", "Certificate revoked"],
  ["CERT_REVOKED_RECONCILED", "Revocation reconciled"],
  ["CERT_RECONCILED", "Status reconciled"],
  ["ISSUER_ADDED", "Issuer added"],
  ["ISSUER_REMOVED", "Issuer removed"],
];

const ENTITIES = [
  ["ALL", "All entities"],
  ["certificate_request", "Certificate requests"],
  ["certificate", "Certificates"],
  ["blockchain", "Blockchain"],
];

const ACTION_META = {
  REQUEST_NEW: { label: "Application submitted", tone: "pending" },
  REQUEST_MODIFY: { label: "Correction requested", tone: "pending" },
  REQUEST_APPROVED: { label: "Approved & issued", tone: "valid" },
  REQUEST_REJECTED: { label: "Rejected", tone: "rejected" },
  CERT_SHOWN: { label: "Shown to student", tone: "valid" },
  CERT_HIDDEN: { label: "Hidden from student", tone: "pending" },
  CERT_REVOKED: { label: "Certificate revoked", tone: "revoked" },
  CERT_REVOKED_RECONCILED: { label: "Revocation reconciled", tone: "revoked" },
  CERT_RECONCILED: { label: "Status reconciled", tone: "neutral" },
  ISSUER_ADDED: { label: "Issuer added", tone: "valid" },
  ISSUER_REMOVED: { label: "Issuer removed", tone: "revoked" },
};

const PAGE_SIZE = 50;

function formatTarget(entity, entityId) {
  if (!entityId) return entity;
  if (entity === "certificate" && /^\d+$/.test(String(entityId))) {
    return certLabel(Number(entityId));
  }
  return entityId;
}

function summarizeDetails(details) {
  if (!details || typeof details !== "object") return "—";
  const parts = [];
  if (details.cert_no) parts.push(certLabel(details.cert_no));
  if (Array.isArray(details.fields) && details.fields.length) parts.push(`Fields: ${details.fields.join(", ")}`);
  if (details.reason) parts.push(`Reason: ${details.reason}`);
  if (details.note) parts.push(`Note: ${details.note}`);
  const tx = details.tx || details.txHash;
  if (tx) parts.push(`Tx: ${String(tx).slice(0, 14)}…`);
  if (parts.length === 0 && Object.keys(details).length > 0) {
    return Object.entries(details).map(([k, v]) => `${k}: ${String(v)}`).join(" · ");
  }
  return parts.length ? parts.join(" · ") : "—";
}

export default function AdminAuditLogs() {
  const [q, setQ] = useState("");
  const [action, setAction] = useState("ALL");
  const [entity, setEntity] = useState("ALL");
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [selected, setSelected] = useState(null);

  const load = async (nextOffset = offset) => {
    setLoading(true);
    setErr("");
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(nextOffset),
      });
      if (action !== "ALL") params.set("action", action);
      if (entity !== "ALL") params.set("entity", entity);
      if (q.trim()) params.set("q", q.trim());
      const res = await api(`/admin/audit-logs?${params.toString()}`);
      setData(res);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setOffset(0);
    load(0);
  }, [action, entity]); // eslint-disable-line

  const onSearch = (e) => {
    e.preventDefault();
    setOffset(0);
    load(0);
  };

  const goPage = (nextOffset) => {
    setOffset(nextOffset);
    load(nextOffset);
  };

  const logs = data?.logs || [];
  const total = data?.total || 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Audit trail</h1>
          <p>Chronological record of certificate applications, approvals, rejections, issuances, corrections, visibility changes, and revocations.</p>
        </div>
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => load(offset)} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <form className="row" onSubmit={onSearch} role="search" style={{ gap: 10 }}>
        <div style={{ flex: "1 1 260px" }}>
          <label htmlFor="audit-q" className="sr-only">Search audit logs</label>
          <input
            id="audit-q"
            type="search"
            placeholder="Actor e-mail, certificate ID, request ID or IP"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div style={{ flex: "0 1 210px" }}>
          <label htmlFor="audit-action" className="sr-only">Filter by action</label>
          <select id="audit-action" value={action} onChange={(e) => setAction(e.target.value)}>
            {ACTIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        <div style={{ flex: "0 1 190px" }}>
          <label htmlFor="audit-entity" className="sr-only">Filter by entity</label>
          <select id="audit-entity" value={entity} onChange={(e) => setEntity(e.target.value)}>
            {ENTITIES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        <button className="btn" type="submit" disabled={loading}>
          <Search size={17} /> Search
        </button>
      </form>

      <div style={{ marginTop: 18 }}>
        {err && <Notice type="error">{err}</Notice>}
        <div className="table-wrap" style={{ marginTop: err ? 12 : 0 }}>
          {loading && !data ? (
            <p className="empty">Loading audit logs…</p>
          ) : logs.length === 0 ? (
            <p className="empty">No audit entries match the current filters.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Target</th>
                  <th>Details</th>
                  <th style={{ textAlign: "right" }}>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const meta = ACTION_META[log.action] || { label: log.action, tone: "neutral" };
                  return (
                    <tr key={log.id}>
                      <td className="small" style={{ whiteSpace: "nowrap" }}>{fmtDate(log.createdAt, true)}</td>
                      <td>
                        <span className={`badge badge-${meta.tone}`}>{meta.label}</span>
                        <div className="small muted hash" style={{ marginTop: 4 }}>{log.action}</div>
                      </td>
                      <td>
                        {log.actor ? (
                          <>
                            <div className="break">{log.actor.email}</div>
                            <div className="small muted">{log.actor.role === "admin" ? "Admin" : "Student"}{log.actor.fullName ? ` · ${log.actor.fullName}` : ""}</div>
                          </>
                        ) : (
                          <span className="muted">System</span>
                        )}
                      </td>
                      <td>
                        <div className="hash break">{formatTarget(log.entity, log.entityId)}</div>
                        <div className="small muted">{log.entity}</div>
                      </td>
                      <td className="small break" style={{ maxWidth: 260 }}>{summarizeDetails(log.details)}</td>
                      <td style={{ textAlign: "right" }}>
                        <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSelected(log)}>
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {total > 0 && (
          <div className="row" style={{ marginTop: 14, justifyContent: "space-between" }}>
            <span className="small muted num">
              Showing {offset + 1}–{Math.min(offset + logs.length, total)} of {total} events
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                disabled={offset === 0 || loading}
                onClick={() => goPage(Math.max(0, offset - PAGE_SIZE))}
              >
                <ChevronLeft size={15} /> Previous
              </button>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                disabled={offset + PAGE_SIZE >= total || loading}
                onClick={() => goPage(offset + PAGE_SIZE)}
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {selected && <AuditDrawer log={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function AuditDrawer({ log, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const meta = ACTION_META[log.action] || { label: log.action, tone: "neutral" };

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={`Audit event #${log.id}`}>
        <div className="drawer-head">
          <div style={{ flex: 1 }}>
            <h2>Audit Event #{log.id}</h2>
            <div className="small muted">{fmtDate(log.createdAt, true)}</div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="drawer-body">
          <dl className="facts">
            <dt>Action</dt>
            <dd>
              <span className={`badge badge-${meta.tone}`}>{meta.label}</span>
              <span className="hash muted" style={{ marginLeft: 8 }}>{log.action}</span>
            </dd>
            <dt>Entity</dt>
            <dd>{log.entity}</dd>
            <dt>Entity ID</dt>
            <dd className="hash">{formatTarget(log.entity, log.entityId)}{log.entityId && log.entity === "certificate" ? ` (${log.entityId})` : ""}</dd>
            <dt>Actor</dt>
            <dd>{log.actor ? `${log.actor.email} (${log.actor.role})` : "System"}</dd>
            {log.actor?.fullName && (
              <>
                <dt>Actor Name</dt>
                <dd>{log.actor.fullName}</dd>
              </>
            )}
            <dt>IP Address</dt>
            <dd className="hash">{log.ip || "—"}</dd>
          </dl>

          <h3 style={{ marginTop: 22 }}>Event Details</h3>
          {log.details && Object.keys(log.details).length > 0 ? (
            <pre
              className="hash"
              style={{
                margin: "10px 0 0",
                padding: 14,
                borderRadius: "var(--r-sm)",
                background: "var(--surface-2)",
                border: "1px solid var(--line)",
                overflowX: "auto",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {JSON.stringify(log.details, null, 2)}
            </pre>
          ) : (
            <p className="muted small" style={{ marginTop: 8 }}>No additional metadata recorded for this event.</p>
          )}
        </div>
        <div className="drawer-foot">
          <button type="button" className="btn btn-quiet" onClick={onClose}>Close</button>
        </div>
      </aside>
    </>
  );
}
