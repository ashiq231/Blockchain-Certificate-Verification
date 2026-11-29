import { Link } from "react-router-dom";
import { FilePlus2, FilePen, Award } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

export default function Overview() {
  const { me } = useAuth();
  const p = me.profile;
  const pendingNew = me.pendingRequests.some((r) => r.type === "NEW");
  const pendingMod = me.pendingRequests.some((r) => r.type === "MODIFY");
  const cert = me.certificate;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Welcome, {p.fullName || p.username}</h1>
          <p>Signed in as {p.email}</p>
        </div>
      </div>
      <div className="options">
        <Link className="option" to="/dashboard/apply">
          <span className="ico"><FilePlus2 size={22} /></span>
          <strong>Apply</strong>
          <span>Apply for your academic certificate with your student ID, department, major and CGPA.</span>
          <span className="state">{cert ? <StatusBadge status="APPROVED" /> : pendingNew ? <StatusBadge status="PENDING" /> : <span className="badge badge-neutral">Not applied yet</span>}</span>
        </Link>
        <Link className="option" to="/dashboard/issue">
          <span className="ico"><FilePen size={22} /></span>
          <strong>Issue / Report</strong>
          <span>Found a mistake in your name, department, major or CGPA? Request a correction.</span>
          <span className="state">{pendingMod ? <StatusBadge status="PENDING" /> : <span className="badge badge-neutral">No open request</span>}</span>
        </Link>
        <Link className="option" to="/dashboard/certificate">
          <span className="ico"><Award size={22} /></span>
          <strong>Certificate</strong>
          <span>View your certificate full screen and download the PDF.</span>
          <span className="state">{cert ? (cert.visible ? <StatusBadge status={cert.status} /> : <span className="badge badge-pending">Unavailable</span>) : <span className="badge badge-neutral">Not issued yet</span>}</span>
        </Link>
      </div>
    </>
  );
}
