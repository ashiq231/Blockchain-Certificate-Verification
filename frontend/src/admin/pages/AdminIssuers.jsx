import { useEffect, useState } from "react";
import { ShieldCheck, Plus, Trash2, KeyRound, Copy, Check } from "lucide-react";
import { api } from "../lib/adminApi.js";
import Notice from "../../components/Notice.jsx";

export default function AdminIssuers() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [removing, setRemoving] = useState("");
  const [msg, setMsg] = useState(null);
  const [copied, setCopied] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      const res = await api("/admin/issuers");
      setData(res);
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const copy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(""), 2000);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const clean = address.trim();
    if (!clean.match(/^0x[0-9a-fA-F]{40}$/)) {
      setMsg({ type: "error", text: "Please provide a valid 0x-prefixed 40-hex-character Ethereum address." });
      return;
    }
    setSubmitting(true);
    setMsg(null);
    try {
      await api("/admin/issuers", { method: "POST", body: { address: clean } });
      setMsg({ type: "ok", text: `Successfully authorized issuer: ${clean}` });
      setAddress("");
      await load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (issuerAddr) => {
    if (!window.confirm(`Are you sure you want to revoke issuer authorization for ${issuerAddr}?`)) return;
    setRemoving(issuerAddr);
    setMsg(null);
    try {
      await api(`/admin/issuers/${issuerAddr}`, { method: "DELETE" });
      setMsg({ type: "ok", text: `Successfully removed issuer authorization for ${issuerAddr}` });
      await load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setRemoving("");
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Authorized Issuers</h1>
          <p>Manage Ethereum wallet addresses authorized to issue and revoke certificates on the smart contract.</p>
        </div>
      </div>

      {msg && <Notice type={msg.type}>{msg.text}</Notice>}

      {data && (
        <div className="split-2" style={{ marginTop: 18 }}>
          <div className="panel">
            <h3><KeyRound size={18} style={{ verticalAlign: -3, marginRight: 6 }} /> Smart Contract Overview</h3>
            <dl className="facts" style={{ marginTop: 14 }}>
              <dt>Contract Address</dt>
              <dd className="hash" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span>{data.contract}</span>
                <button type="button" className="icon-btn" onClick={() => copy(data.contract)} title="Copy contract address">
                  {copied === data.contract ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                </button>
              </dd>
              <dt>Contract Owner</dt>
              <dd className="hash" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span>{data.owner}</span>
                <button type="button" className="icon-btn" onClick={() => copy(data.owner)} title="Copy owner address">
                  {copied === data.owner ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                </button>
              </dd>
              <dt>Backend Signer</dt>
              <dd className="hash" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span>{data.backendIssuer}</span>
                <button type="button" className="icon-btn" onClick={() => copy(data.backendIssuer)} title="Copy backend signer address">
                  {copied === data.backendIssuer ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                </button>
              </dd>
              <dt>Active Issuers</dt>
              <dd><strong>{data.issuers?.length || 0}</strong> authorized wallets</dd>
            </dl>
          </div>

          <div className="panel">
            <h3><Plus size={18} style={{ verticalAlign: -3, marginRight: 6 }} /> Add Authorized Issuer</h3>
            <p className="small muted" style={{ marginTop: 6, marginBottom: 14 }}>
              Authorize a new Ethereum wallet to sign and issue certificates on the blockchain.
            </p>
            <form onSubmit={handleAdd} className="stack">
              <div className="field">
                <label htmlFor="issuer-address">Ethereum Address (0x...)</label>
                <input
                  id="issuer-address"
                  type="text"
                  placeholder="0x71C...4982"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
              <button className="btn btn-primary" type="submit" disabled={submitting || !address.trim()}>
                {submitting ? "Submitting to Blockchain…" : "Authorize Issuer Wallet"}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="panel" style={{ marginTop: 22 }}>
        <h3><ShieldCheck size={18} style={{ verticalAlign: -3, marginRight: 6 }} /> Registered Issuer Wallets</h3>
        {loading ? (
          <p className="muted" style={{ padding: 20 }}>Loading issuers from blockchain…</p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Wallet Address</th>
                  <th>Roles & Privileges</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.issuers?.map((issuer) => {
                  const isOwner = issuer.isOwner;
                  const isBackend = issuer.isBackend;
                  const isBusy = removing === issuer.address;
                  return (
                    <tr key={issuer.address}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className="hash" style={{ fontFamily: "monospace", fontSize: "0.95em" }}>{issuer.address}</span>
                          <button type="button" className="icon-btn" onClick={() => copy(issuer.address)} title="Copy address">
                            {copied === issuer.address ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                          </button>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {isOwner && <span className="status-badge" style={{ background: "#7c3aed20", color: "#7c3aed", borderColor: "#7c3aed50" }}>Contract Owner</span>}
                          {isBackend && <span className="status-badge" style={{ background: "#0284c720", color: "#0284c7", borderColor: "#0284c750" }}>Active Backend</span>}
                          {!isOwner && !isBackend && <span className="status-badge" style={{ background: "#16a34a20", color: "#16a34a", borderColor: "#16a34a50" }}>Authorized Issuer</span>}
                        </div>
                      </td>
                      <td>
                        <span className="status-badge status-valid">Active</span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        {isOwner ? (
                          <span className="small muted" title="Contract owner cannot be removed as issuer">Protected</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRemove(issuer.address)}
                            disabled={isBusy}
                          >
                            <Trash2 size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
                            {isBusy ? "Removing…" : "Remove"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
