const readline = require("readline-sync");
const { ethers } = require("ethers");

// 🚨 Buraya deploy ettiğimiz adresi yazıyoruz
const CONTRACT_ADDRESS = "0x21f30241aBc6B446cb425FC4D2B1040a58103982";

// ABI'yi hardhat artifacts klasöründen çekiyoruz (docker'da /artifacts olarak mount edildi)
const contractJson = require("/artifacts/contracts/CertificateRegistry.sol/CertificateRegistry.json");
const abi = contractJson.abi;

// Docker ağı içinden ganache'a bağlanmak için hostname: ganache
const RPC_URL = "http://ganache:8545";

async function getContract() {
  const provider = new ethers.providers.JsonRpcProvider(RPC_URL);
  const signer = provider.getSigner(0); // Ganache'daki ilk hesap (ayni zamanda deploy eden)
  return new ethers.Contract(CONTRACT_ADDRESS, abi, signer);
}

function buildHolderHash(ogrNo, adSoyad, salt) {
  const input = `${ogrNo}|${adSoyad}|${salt}`;
  const bytes = ethers.utils.toUtf8Bytes(input);
  return ethers.utils.keccak256(bytes);
}

async function handleIssue() {
  const contract = await getContract();

  console.log("=== Sertifika Olusturma ===");
  const ogrNo = readline.question("Ogrenci No: ");
  const adSoyad = readline.question("Ad Soyad: ");
  const salt = readline.question("Gizli Salt (rastgele, sadece sende kalsin): ");
  const title = readline.question("Sertifika / Ders Basligi: ");
  const days = readline.questionInt("Gecerlilik suresi (gun cinsinden, sinirsiz icin 0): ");

  const holderHash = buildHolderHash(ogrNo, adSoyad, salt);

  let expiresAt = 0;
  if (days > 0) {
    const nowSec = Math.floor(Date.now() / 1000);
    expiresAt = nowSec + days * 24 * 60 * 60;
  }

  console.log("Olusturulan holderHash:", holderHash);
  console.log("Blockchain'e gonderiliyor...");

  const tx = await contract.issueCertificate(holderHash, title, expiresAt);
  const receipt = await tx.wait();

  const event = receipt.events.find((e) => e.event === "CertificateIssued");
  const id = event.args.id.toNumber();

  console.log("✅ Sertifika olusturuldu. ID:", id);
  console.log("Bu ID ve salt bilgini kaybetmeyi unutma!");
}

async function handleVerify() {
  const contract = await getContract();

  console.log("=== Sertifika Dogrulama ===");
  const id = readline.questionInt("Sertifika ID: ");
  const ogrNo = readline.question("Ogrenci No: ");
  const adSoyad = readline.question("Ad Soyad: ");
  const salt = readline.question("Gizli Salt: ");

  const holderHash = buildHolderHash(ogrNo, adSoyad, salt);

  const [isValid, isRevoked, isExpired] = await contract.verifyCertificate(
    id,
    holderHash
  );

  console.log("Holder hash:", holderHash);
  console.log("Gecerlilik durumu:");
  console.log("  ✔ Gecerli mi       :", isValid);
  console.log("  ❌ Iptal edildi mi :", isRevoked);
  console.log("  ⏰ Suresi gecti mi  :", isExpired);
}

async function handleRevoke() {
  const contract = await getContract();

  console.log("=== Sertifika Iptali ===");
  const id = readline.questionInt("Sertifika ID: ");

  const tx = await contract.revokeCertificate(id);
  await tx.wait();

  console.log("✅ Sertifika iptal edildi. ID:", id);
}

async function main() {
  const cmd =
    process.argv[2] ||
    readline.question("Komut sec (issue / verify / revoke): ");

  if (cmd === "issue") {
    await handleIssue();
  } else if (cmd === "verify") {
    await handleVerify();
  } else if (cmd === "revoke") {
    await handleRevoke();
  } else {
    console.log("Bilinmeyen komut. issue / verify / revoke kullan.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Hata:", err);
    process.exit(1);
  });
