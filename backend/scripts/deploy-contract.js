// Deploys CertificateVerification once to a real test network (e.g. Sepolia).
// Reads CHAIN_RPC_URL, CHAIN_ID and ISSUER_PRIVATE_KEY from backend/.env.
//   cd backend && node scripts/deploy-contract.js
import "dotenv/config";
import fs from "node:fs";
import { ethers } from "ethers";

const { CHAIN_RPC_URL, CHAIN_ID, ISSUER_PRIVATE_KEY } = process.env;
const fail = (msg) => { console.error(msg); process.exit(1); };

if (!CHAIN_RPC_URL || !CHAIN_ID || !ISSUER_PRIVATE_KEY) fail("Set CHAIN_RPC_URL, CHAIN_ID and ISSUER_PRIVATE_KEY in backend/.env first.");
if (CHAIN_ID === "1") fail("Refusing to deploy to Ethereum mainnet from this script.");

const artifact = JSON.parse(fs.readFileSync(new URL("../src/blockchain/CertificateVerification.json", import.meta.url)));
const provider = new ethers.JsonRpcProvider(CHAIN_RPC_URL);
const { chainId } = await provider.getNetwork();
if (String(chainId) !== CHAIN_ID) fail(`The RPC is on chain ${chainId}, but CHAIN_ID=${CHAIN_ID}.`);

const wallet = new ethers.Wallet(ISSUER_PRIVATE_KEY, provider);
if (CHAIN_ID !== "31337" && wallet.address === "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266") {
  fail("This is the public Hardhat test key. Create a new wallet for a real network.");
}
const balance = await provider.getBalance(wallet.address);
console.log(`Deployer ${wallet.address}, balance ${ethers.formatEther(balance)} ETH`);
if (balance === 0n) fail("The wallet has no ETH. Get test ETH from a Sepolia faucet first.");

const contract = await new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet).deploy();
console.log(`Waiting for transaction ${contract.deploymentTransaction().hash} ...`);
await contract.waitForDeployment();
console.log(`\nCONTRACT_ADDRESS=${await contract.getAddress()}`);
