const { expect } = require("chai");
const { ethers } = require("hardhat");

const Status = { None: 0n, Valid: 1n, Revoked: 2n, Superseded: 3n };
const h = (s) => ethers.sha256(ethers.toUtf8Bytes(s));

describe("CertificateVerification", function () {
  let contract, owner, issuer, otherIssuer, outsider;

  beforeEach(async function () {
    [owner, issuer, otherIssuer, outsider] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CertificateVerification");
    contract = await Factory.deploy();
    await contract.waitForDeployment();
    await contract.addIssuer(issuer.address);
    await contract.addIssuer(otherIssuer.address);
  });

  async function issue(signer = issuer, name = "Alice Rahman", cid = "QmCid1", file = "file-1", prev = 0) {
    const tx = await contract.connect(signer).issueCertificate(name, cid, h(file), prev);
    await tx.wait();
    return await contract.certificateCount();
  }

  describe("Deployment & issuer management", function () {
    it("sets the deployer as owner and authorised issuer", async function () {
      expect(await contract.owner()).to.equal(owner.address);
      expect(await contract.authorizedIssuers(owner.address)).to.equal(true);
    });

    it("lets only the owner add and remove issuers", async function () {
      await expect(contract.connect(outsider).addIssuer(outsider.address)).to.be.revertedWith("Only owner");
      await expect(contract.removeIssuer(issuer.address))
        .to.emit(contract, "IssuerRemoved")
        .withArgs(issuer.address, owner.address);
      expect(await contract.authorizedIssuers(issuer.address)).to.equal(false);
    });

    it("rejects duplicate issuers, zero address and removing the owner", async function () {
      await expect(contract.addIssuer(issuer.address)).to.be.revertedWith("Already an issuer");
      await expect(contract.addIssuer(ethers.ZeroAddress)).to.be.revertedWith("Invalid address");
      await expect(contract.removeIssuer(owner.address)).to.be.revertedWith("Cannot remove owner");
    });
  });

  describe("Issuance (FR-03, FR-04, FR-06)", function () {
    it("issues a certificate and stores all on-chain fields", async function () {
      await expect(contract.connect(issuer).issueCertificate("Alice Rahman", "QmCid1", h("file-1"), 0))
        .to.emit(contract, "CertificateIssued");
      const c = await contract.verifyCertificate(1);
      expect(c.id).to.equal(1n);
      expect(c.studentName).to.equal("Alice Rahman");
      expect(c.ipfsCID).to.equal("QmCid1");
      expect(c.fileHash).to.equal(h("file-1"));
      expect(c.issuer).to.equal(issuer.address);
      expect(c.status).to.equal(Status.Valid);
      expect(c.previousVersion).to.equal(0n);
      expect(c.issueDate).to.be.greaterThan(0n);
    });

    it("generates sequential unique IDs", async function () {
      expect(await issue(issuer, "A", "Qm1", "f1")).to.equal(1n);
      expect(await issue(issuer, "B", "Qm2", "f2")).to.equal(2n);
    });

    it("blocks unauthorised accounts", async function () {
      await expect(
        contract.connect(outsider).issueCertificate("X", "Qm", h("x"), 0)
      ).to.be.revertedWith("Not an authorized issuer");
    });

    it("validates inputs", async function () {
      await expect(contract.connect(issuer).issueCertificate("", "Qm", h("x"), 0)).to.be.revertedWith("Student name required");
      await expect(contract.connect(issuer).issueCertificate("X", "", h("x"), 0)).to.be.revertedWith("IPFS CID required");
      await expect(contract.connect(issuer).issueCertificate("X", "Qm", ethers.ZeroHash, 0)).to.be.revertedWith("File hash required");
    });

    it("rejects the same file being registered twice", async function () {
      await issue();
      await expect(issue(issuer, "Other", "Qm9", "file-1")).to.be.revertedWith("Certificate file already registered");
    });
  });

  describe("Verification (FR-07)", function () {
    it("returns status None for unknown IDs", async function () {
      const c = await contract.verifyCertificate(99);
      expect(c.status).to.equal(Status.None);
      expect(await contract.isValid(99)).to.equal(false);
    });

    it("finds a certificate by file hash", async function () {
      await issue();
      expect(await contract.getCertificateIdByHash(h("file-1"))).to.equal(1n);
      expect(await contract.getCertificateIdByHash(h("unknown"))).to.equal(0n);
    });
  });

  describe("Revocation (FR-09)", function () {
    it("revokes while preserving the record", async function () {
      await issue();
      await expect(contract.connect(issuer).revokeCertificate(1, "Issued in error"))
        .to.emit(contract, "CertificateRevoked");
      const c = await contract.verifyCertificate(1);
      expect(c.status).to.equal(Status.Revoked);
      expect(c.revokeReason).to.equal("Issued in error");
      expect(c.revokedAt).to.be.greaterThan(0n);
      expect(c.studentName).to.equal("Alice Rahman");
      expect(c.ipfsCID).to.equal("QmCid1");
      expect(await contract.isValid(1)).to.equal(false);
    });

    it("allows the owner to revoke any certificate", async function () {
      await issue();
      await contract.connect(owner).revokeCertificate(1, "Admin decision");
      expect((await contract.verifyCertificate(1)).status).to.equal(Status.Revoked);
    });

    it("blocks other issuers and outsiders from revoking", async function () {
      await issue();
      await expect(contract.connect(otherIssuer).revokeCertificate(1, "x")).to.be.revertedWith("Not allowed to revoke");
      await expect(contract.connect(outsider).revokeCertificate(1, "x")).to.be.revertedWith("Not allowed to revoke");
    });

    it("rejects double revocation, missing reason and unknown IDs", async function () {
      await issue();
      await expect(contract.connect(issuer).revokeCertificate(1, "")).to.be.revertedWith("Reason required");
      await contract.connect(issuer).revokeCertificate(1, "x");
      await expect(contract.connect(issuer).revokeCertificate(1, "x")).to.be.revertedWith("Only valid certificates can be revoked");
      await expect(contract.connect(issuer).revokeCertificate(42, "x")).to.be.revertedWith("Certificate does not exist");
    });
  });

  describe("Version control (FR-10)", function () {
    it("links a reissued certificate and supersedes the old one", async function () {
      await issue();
      await expect(contract.connect(issuer).issueCertificate("Alice Rahman", "QmCid2", h("file-2"), 1))
        .to.emit(contract, "CertificateSuperseded")
        .withArgs(1, 2, (v) => v > 0n);
      const oldC = await contract.verifyCertificate(1);
      const newC = await contract.verifyCertificate(2);
      expect(oldC.status).to.equal(Status.Superseded);
      expect(oldC.nextVersion).to.equal(2n);
      expect(newC.status).to.equal(Status.Valid);
      expect(newC.previousVersion).to.equal(1n);
    });

    it("returns the full version history from any version", async function () {
      await issue(issuer, "A", "Qm1", "f1");
      await issue(issuer, "A", "Qm2", "f2", 1);
      await issue(issuer, "A", "Qm3", "f3", 2);
      const expected = [1n, 2n, 3n];
      expect(await contract.getVersionHistory(1)).to.deep.equal(expected);
      expect(await contract.getVersionHistory(2)).to.deep.equal(expected);
      expect(await contract.getVersionHistory(3)).to.deep.equal(expected);
    });

    it("rejects reissuing a missing, revoked or superseded certificate", async function () {
      await expect(issue(issuer, "A", "Qm1", "f1", 7)).to.be.revertedWith("Previous version does not exist");
      await issue(issuer, "A", "Qm1", "f1");
      await contract.connect(issuer).revokeCertificate(1, "x");
      await expect(issue(issuer, "A", "Qm2", "f2", 1)).to.be.revertedWith("Previous version is not valid");
      await issue(issuer, "B", "Qm3", "f3");
      await issue(issuer, "B", "Qm4", "f4", 2);
      await expect(issue(issuer, "B", "Qm5", "f5", 2)).to.be.revertedWith("Previous version is not valid");
    });
  });

  describe("Gas cost evaluation (NFR-03)", function () {
    it("keeps deployment and core functions well below the block gas limit", async function () {
      const Factory = await ethers.getContractFactory("CertificateVerification");
      const c = await Factory.deploy();
      const deployReceipt = await c.deploymentTransaction().wait();
      const block = await ethers.provider.getBlock("latest");
      const issueReceipt = await (await c.issueCertificate("Alice", "QmCid", h("g1"), 0)).wait();
      const reissueReceipt = await (await c.issueCertificate("Alice", "QmCid2", h("g2"), 1)).wait();
      const revokeReceipt = await (await c.revokeCertificate(2, "test")).wait();

      const pct = (g) => ((Number(g) / Number(block.gasLimit)) * 100).toFixed(2) + "%";
      console.log("      Block gas limit :", block.gasLimit.toString());
      console.log("      Deployment      :", deployReceipt.gasUsed.toString(), pct(deployReceipt.gasUsed));
      console.log("      Issue           :", issueReceipt.gasUsed.toString(), pct(issueReceipt.gasUsed));
      console.log("      Reissue (v2)    :", reissueReceipt.gasUsed.toString(), pct(reissueReceipt.gasUsed));
      console.log("      Revoke          :", revokeReceipt.gasUsed.toString(), pct(revokeReceipt.gasUsed));

      expect(deployReceipt.gasUsed).to.be.lessThan(block.gasLimit / 10n);
      expect(issueReceipt.gasUsed).to.be.lessThan(block.gasLimit / 50n);
    });
  });
});
