import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h3>DIU CertChain</h3>
            <p className="small" style={{ maxWidth: "42ch" }}>
              Blockchain-based academic certificate issuance and verification for Daffodil International University.
            </p>
          </div>
          <div>
            <h3>Services</h3>
            <ul>
              <li><Link to="/verify">Verify a certificate</Link></li>
              <li><Link to="/register">Create a student account</Link></li>
              <li><Link to="/dashboard/apply">Apply for a certificate</Link></li>
            </ul>
          </div>
          <div>
            <h3>Information</h3>
            <ul>
              <li><Link to="/privacy">Privacy policy</Link></li>
              <li><Link to="/terms">Terms and conditions</Link></li>
              <li><Link to="/contact">Contact</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-base">
          <span>© {new Date().getFullYear()} DIU CertChain · University project</span>
          <span>Secured with Ethereum smart contracts and IPFS</span>
        </div>
      </div>
    </footer>
  );
}
