const hre = require("hardhat");

async function main() {
  const { ethers } = hre;

  // Ganache üstündeki ilk hesabı al
  const [deployer] = await ethers.getSigners();

  console.log("Deploy eden adres:", deployer.address);

  const balance = await deployer.getBalance();
  console.log(
    "Deploy eden adres bakiyesi:",
    ethers.utils.formatEther(balance),
    "ETH"
  );

  // Kontrat factory'sini al
  const CertificateRegistry = await ethers.getContractFactory(
    "CertificateRegistry"
  );

  // Constructor'da issuerName veriyoruz
  const contract = await CertificateRegistry.deploy(
    "KTUN Blockchain Sertifika Sistemi"
  );

  await contract.deployed();

  console.log("CertificateRegistry kontratı su adrese deploy edildi:");
  console.log(contract.address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deploy sırasında hata:", error);
    process.exit(1);
  });
