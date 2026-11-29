// Copies the compiled ABI + bytecode into the backend so it can deploy / call the contract.
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");
async function main() {
  await hre.run("compile");
  const a = await hre.artifacts.readArtifact("CertificateVerification");
  const out = path.join(__dirname, "..", "..", "src", "blockchain", "CertificateVerification.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ contractName: a.contractName, abi: a.abi, bytecode: a.bytecode }, null, 2));
  console.log("Artifact written to", out);
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
