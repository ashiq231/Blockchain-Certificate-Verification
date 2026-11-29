import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/adminApi.js";
import { fmtDate } from "../../lib/format.js";
import Notice from "../../components/Notice.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

export default function AdminDashboard() {
  const [s, setS] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api("/admin/stats").then(setS).catch((e) => setErr(e.message));
  }, []);

  if (err) return <Notice type="error">{err}</Notice>;
  if (!s) return <p className="muted">Loading…</p>;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Requests waiting for review and certificates on the blockchain.</p>
        </div>
      </div>
      <div className="stats">
        <Link className="stat" to="/superadmin/requests/new">
          <div className="v">{s.requests.pendingNew}</div>
          <div className="l">New requests waiting</div>
        </Link>
        <Link className="stat" to="/superadmin/requests/modify">
          <div className="v">{s.requests.pendingModify}</div>
          <div className="l">Modify requests waiting</div>
        </Link>
        <Link className="stat" to="/superadmin/resolution">
          <div className="v">{s.certificates.valid}</div>
          <div className="l">Valid certificates</div>
        </Link>
        <Link className="stat" to="/superadmin/resolution">
          <div className="v">{s.certificates.hidden}</div>
          <div className="l">Hidden from students</div>
        </Link>
      </div>
      <div className="stats" style={{ marginTop: 14 }}>
        <div className="stat"><div className="v">{s.students}</div><div className="l">Registered students</div></div>
        <div className="stat"><div className="v">{s.requests.approved}</div><div className="l">Requests approved</div></div>
        <div className="stat"><div className="v">{s.requests.rejected}</div><div className="l">Requests rejected</div></div>
        <div className="stat"><div className="v">{s.verifications}</div><div className="l">Public verifications</div></div>
      </div>
      <div className="split-2" style={{ marginTop: 22 }}>
        <div className="panel">
          <h3>Latest requests</h3>
          {s.recent.length === 0 ? <p className="muted">No requests yet.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>E-mail</th><th>Type</th><th>Status</th><th>Received</th></tr></thead>
                <tbody>{s.recent.map((r) => (
                  <tr key={r.id}>
                    <td className="break">{r.email}</td>
                    <td>{r.type === "NEW" ? "New" : "Modify"}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="small">{fmtDate(r.createdAt, true)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
        <div className="panel">
          <h3>Blockchain</h3>
          {s.chain ? (
            <dl className="facts">
              <dt>Network</dt><dd>{s.chain.chainName} ({s.chain.chainId})</dd>
              <dt>Contract</dt><dd className="hash">{s.chain.contract}</dd>
              <dt>Issuer wallet</dt><dd className="hash">{s.chain.issuer}</dd>
              <dt>Superseded</dt><dd>{s.certificates.superseded}</dd>
              <dt>Revoked</dt><dd>{s.certificates.revoked}</dd>
            </dl>
          ) : <Notice type="error" title="Blockchain not reachable">Certificates cannot be issued until the network is available.</Notice>}
        </div>
      </div>
    </>
  );
}
