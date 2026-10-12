const LABEL = { VALID: "Valid", REVOKED: "Revoked", SUPERSEDED: "Superseded", PENDING: "Pending review", APPROVED: "Approved", REJECTED: "Rejected" };

export default function StatusBadge({ status }) {
  const s = String(status || "").toUpperCase();
  return <span className={`badge badge-${s.toLowerCase() || "neutral"}`}>{LABEL[s] || status}</span>;
}
