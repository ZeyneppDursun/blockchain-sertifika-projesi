const { expect } = require("chai");
const { ethers, network } = require("hardhat");

describe("CertificateRegistry", function () {
  async function deployFixture() {
    const [owner, other] = await ethers.getSigners();

    const CertificateRegistry = await ethers.getContractFactory(
      "CertificateRegistry"
    );
    const registry = await CertificateRegistry.deploy(
      "KTUN Blockchain Sertifika Sistemi"
    );
    await registry.deployed();

    return { registry, owner, other };
  }

  it("constructor ile owner ve issuerName dogru ayarlanmali", async function () {
    const { registry, owner } = await deployFixture();

    expect(await registry.owner()).to.equal(owner.address);
    expect(await registry.issuerName()).to.equal(
      "KTUN Blockchain Sertifika Sistemi"
    );
  });

  it("owner yeni sertifika olusturabilmeli", async function () {
    const { registry } = await deployFixture();

    const holderHash = ethers.utils.keccak256(
      ethers.utils.toUtf8Bytes("ogrNo|AdSoyad|salt")
    );
    const expiresAt =
      Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60; // 1 yil

    const tx = await registry.issueCertificate(
      holderHash,
      "Blockchain Dersi",
      expiresAt
    );
    const receipt = await tx.wait();

    const event = receipt.events.find(
      (e) => e.event === "CertificateIssued"
    );
    const id = event.args.id.toNumber();

    expect(id).to.equal(1);

    const cert = await registry.getCertificate(id);
    expect(cert.holderHash).to.equal(holderHash);
    expect(cert.title).to.equal("Blockchain Dersi");
    expect(cert.issuer).to.equal("KTUN Blockchain Sertifika Sistemi");
    expect(cert.revoked).to.equal(false);
  });

  it("owner olmayan sertifika olusturamamali", async function () {
    const { registry, other } = await deployFixture();

    const holderHash = ethers.utils.keccak256(
      ethers.utils.toUtf8Bytes("ogrNo|AdSoyad|salt")
    );
    const expiresAt = Math.floor(Date.now() / 1000) + 1000;

    let error = null;
    try {
      await registry
        .connect(other)
        .issueCertificate(holderHash, "Ders", expiresAt);
    } catch (e) {
      error = e;
    }

    expect(error).to.not.equal(null);
    // Hardhat'te revert mesajı error.message icinde olur
    expect(error.message).to.include("Only owner");
  });

  it("revoke sonrasi verify gecersiz donmeli", async function () {
    const { registry } = await deployFixture();

    const holderHash = ethers.utils.keccak256(
      ethers.utils.toUtf8Bytes("ogrNo|AdSoyad|salt")
    );
    const expiresAt = Math.floor(Date.now() / 1000) + 1000;

    const tx = await registry.issueCertificate(
      holderHash,
      "Ders",
      expiresAt
    );
    const receipt = await tx.wait();
    const event = receipt.events.find(
      (e) => e.event === "CertificateIssued"
    );
    const id = event.args.id.toNumber();

    let [isValid, isRevoked, isExpired] =
      await registry.verifyCertificate(id, holderHash);
    expect(isValid).to.equal(true);
    expect(isRevoked).to.equal(false);
    expect(isExpired).to.equal(false);

    await registry.revokeCertificate(id);

    [isValid, isRevoked, isExpired] = await registry.verifyCertificate(
      id,
      holderHash
    );
    expect(isValid).to.equal(false);
    expect(isRevoked).to.equal(true);
    expect(isExpired).to.equal(false);
  });

  it("suresi gecmis sertifika expired donmeli ve valid olmamali", async function () {
    const { registry } = await deployFixture();

    const holderHash = ethers.utils.keccak256(
      ethers.utils.toUtf8Bytes("ogrNo|AdSoyad|salt2")
    );

    // EVM'den gercek block zamanini al
    const block = await ethers.provider.getBlock("latest");
    const now = block.timestamp;
    const expiresAt = now - 10; // Simdiden 10 sn onceki bir zaman => zaten gecmis

    const tx = await registry.issueCertificate(
      holderHash,
      "Kisa Sureli Ders",
      expiresAt
    );
    const receipt = await tx.wait();
    const event = receipt.events.find(
      (e) => e.event === "CertificateIssued"
    );
    const id = event.args.id.toNumber();

    const [isValid, isRevoked, isExpired] =
      await registry.verifyCertificate(id, holderHash);

    expect(isValid).to.equal(false);
    expect(isRevoked).to.equal(false);
    expect(isExpired).to.equal(true);
  });
});
