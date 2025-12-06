// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title CertificateRegistry
/// @notice Sadece sertifika özeti (hash) ve minimum meta veriyi zincire yazar.
///         Gerçek kişisel veriler (isim, okul no vs.) off-chain tutulur.
contract CertificateRegistry {
    address public owner;
    string public issuerName;

    struct Certificate {
        bytes32 holderHash;   // Öğrenciye ait hash (ogrNo + adSoyad + salt)
        string title;         // Sertifika / ders adı
        string issuer;        // Veren kurum / kişi
        uint256 issuedAt;     // Oluşturulma zamanı (block timestamp)
        uint256 expiresAt;    // Geçerlilik bitiş tarihi (0 ise süresiz)
        bool revoked;         // İptal edildi mi?
    }

    uint256 public certificateCount;
    mapping(uint256 => Certificate) private certificates;

    event CertificateIssued(
        uint256 indexed id,
        bytes32 indexed holderHash,
        string title,
        string issuer,
        uint256 issuedAt,
        uint256 expiresAt
    );

    event CertificateRevoked(uint256 indexed id);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor(string memory _issuerName) {
        owner = msg.sender;
        issuerName = _issuerName;
    }

    function issueCertificate(
        bytes32 holderHash,
        string calldata title,
        uint256 expiresAt
    ) external onlyOwner returns (uint256) {
        uint256 newId = ++certificateCount;

        certificates[newId] = Certificate({
            holderHash: holderHash,
            title: title,
            issuer: issuerName,
            issuedAt: block.timestamp,
            expiresAt: expiresAt,
            revoked: false
        });

        emit CertificateIssued(
            newId,
            holderHash,
            title,
            issuerName,
            block.timestamp,
            expiresAt
        );

        return newId;
    }

    function revokeCertificate(uint256 id) external onlyOwner {
        require(id > 0 && id <= certificateCount, "Invalid id");
        Certificate storage cert = certificates[id];
        require(!cert.revoked, "Already revoked");

        cert.revoked = true;
        emit CertificateRevoked(id);
    }

    function getCertificate(uint256 id)
        external
        view
        returns (
            bytes32 holderHash,
            string memory title,
            string memory issuer,
            uint256 issuedAt,
            uint256 expiresAt,
            bool revoked
        )
    {
        require(id > 0 && id <= certificateCount, "Invalid id");
        Certificate storage cert = certificates[id];
        return (
            cert.holderHash,
            cert.title,
            cert.issuer,
            cert.issuedAt,
            cert.expiresAt,
            cert.revoked
        );
    }

    function verifyCertificate(uint256 id, bytes32 holderHash)
        external
        view
        returns (bool isValid, bool isRevoked, bool isExpired)
    {
        if (id == 0 || id > certificateCount) {
            return (false, false, false);
        }

        Certificate storage cert = certificates[id];

        bool hashMatches = (cert.holderHash == holderHash);
        bool revoked = cert.revoked;
        bool expired = (cert.expiresAt != 0 && block.timestamp > cert.expiresAt);

        bool valid = hashMatches && !revoked && !expired;

        return (valid, revoked, expired);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Zero address");
        owner = newOwner;
    }
}
