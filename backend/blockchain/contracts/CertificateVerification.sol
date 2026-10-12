// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title CertificateVerification
 * @notice Blockchain-Based Academic Certificate Verification System.
 *
 * Responsibilities (see Project Report, Sections 3, 8 and 10):
 *  - FR-03 / FR-06  Issue certificates and register ID, hash, IPFS CID, status,
 *                   version reference, timestamp and issuer address on-chain.
 *  - FR-04          Every certificate carries a unique SHA-256 file hash.
 *  - FR-07          Read-only verification by certificate ID or by file hash.
 *  - FR-09          Revocation that never deletes data: status -> REVOKED,
 *                   with timestamp and reason, in a new transaction.
 *  - FR-10          Version chaining: a reissued certificate links to its
 *                   previous version, which is marked SUPERSEDED.
 *  - NFR-01         Only authorised issuer addresses can write data.
 *  - NFR-07         Only hashes / CIDs and non-sensitive metadata are stored.
 */
contract CertificateVerification {
    enum Status {
        None,       // 0 - certificate does not exist
        Valid,      // 1 - issued and currently valid
        Revoked,    // 2 - revoked by issuer / admin
        Superseded  // 3 - replaced by a newer version
    }

    struct Certificate {
        uint256 id;
        string studentName;
        string ipfsCID;
        bytes32 fileHash;
        address issuer;
        uint256 issueDate;
        Status status;
        uint256 previousVersion; // 0 when this is the first version
        uint256 nextVersion;     // 0 when this is the latest version
        uint256 revokedAt;       // 0 when not revoked
        string revokeReason;
    }

    address public owner;
    uint256 public certificateCount;

    mapping(address => bool) public authorizedIssuers;
    mapping(uint256 => Certificate) private certificates;
    mapping(bytes32 => uint256) private hashToCertificateId;

    // ----------------------------------------------------------------- events
    event IssuerAdded(address indexed issuer, address indexed addedBy);
    event IssuerRemoved(address indexed issuer, address indexed removedBy);
    event CertificateIssued(
        uint256 indexed certificateId,
        address indexed issuer,
        bytes32 fileHash,
        string ipfsCID,
        uint256 previousVersion,
        uint256 timestamp
    );
    event CertificateSuperseded(uint256 indexed oldCertificateId, uint256 indexed newCertificateId, uint256 timestamp);
    event CertificateRevoked(uint256 indexed certificateId, address indexed revokedBy, string reason, uint256 timestamp);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // -------------------------------------------------------------- modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyIssuer() {
        require(authorizedIssuers[msg.sender], "Not an authorized issuer");
        _;
    }

    modifier certificateExists(uint256 certificateId) {
        require(certificates[certificateId].status != Status.None, "Certificate does not exist");
        _;
    }

    constructor() {
        owner = msg.sender;
        authorizedIssuers[msg.sender] = true;
        emit OwnershipTransferred(address(0), msg.sender);
        emit IssuerAdded(msg.sender, msg.sender);
    }

    // ------------------------------------------------------ issuer management
    function addIssuer(address issuer) external onlyOwner {
        require(issuer != address(0), "Invalid address");
        require(!authorizedIssuers[issuer], "Already an issuer");
        authorizedIssuers[issuer] = true;
        emit IssuerAdded(issuer, msg.sender);
    }

    function removeIssuer(address issuer) external onlyOwner {
        require(authorizedIssuers[issuer], "Not an issuer");
        require(issuer != owner, "Cannot remove owner");
        authorizedIssuers[issuer] = false;
        emit IssuerRemoved(issuer, msg.sender);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
        if (!authorizedIssuers[newOwner]) {
            authorizedIssuers[newOwner] = true;
            emit IssuerAdded(newOwner, msg.sender);
        }
    }

    // ---------------------------------------------------------------- issuing
    /**
     * @notice Issue a new certificate, or a new version of an existing one.
     * @param studentName      Student name printed on the certificate.
     * @param ipfsCID          CID returned by IPFS (Pinata) for the certificate file.
     * @param fileHash         SHA-256 hash of the certificate file.
     * @param previousVersion  ID of the certificate being replaced, or 0 for a new one.
     * @return certificateId   The newly generated certificate ID.
     */
    function issueCertificate(
        string calldata studentName,
        string calldata ipfsCID,
        bytes32 fileHash,
        uint256 previousVersion
    ) external onlyIssuer returns (uint256 certificateId) {
        require(bytes(studentName).length > 0, "Student name required");
        require(bytes(ipfsCID).length > 0, "IPFS CID required");
        require(fileHash != bytes32(0), "File hash required");
        require(hashToCertificateId[fileHash] == 0, "Certificate file already registered");

        if (previousVersion != 0) {
            Certificate storage prev = certificates[previousVersion];
            require(prev.status != Status.None, "Previous version does not exist");
            require(prev.status == Status.Valid, "Previous version is not valid");
        }

        certificateCount += 1;
        certificateId = certificateCount;

        Certificate storage cert = certificates[certificateId];
        cert.id = certificateId;
        cert.studentName = studentName;
        cert.ipfsCID = ipfsCID;
        cert.fileHash = fileHash;
        cert.issuer = msg.sender;
        cert.issueDate = block.timestamp;
        cert.status = Status.Valid;
        cert.previousVersion = previousVersion;

        hashToCertificateId[fileHash] = certificateId;

        if (previousVersion != 0) {
            Certificate storage prev = certificates[previousVersion];
            prev.status = Status.Superseded;
            prev.nextVersion = certificateId;
            emit CertificateSuperseded(previousVersion, certificateId, block.timestamp);
        }

        emit CertificateIssued(certificateId, msg.sender, fileHash, ipfsCID, previousVersion, block.timestamp);
    }

    // ------------------------------------------------------------- revocation
    /**
     * @notice Revoke a certificate. Data is preserved; only the status changes.
     *         Callable by the issuer that issued it, or by the contract owner.
     */
    function revokeCertificate(uint256 certificateId, string calldata reason)
        external
        certificateExists(certificateId)
    {
        Certificate storage cert = certificates[certificateId];
        require(
            msg.sender == owner || (authorizedIssuers[msg.sender] && msg.sender == cert.issuer),
            "Not allowed to revoke"
        );
        require(cert.status == Status.Valid, "Only valid certificates can be revoked");
        require(bytes(reason).length > 0, "Reason required");

        cert.status = Status.Revoked;
        cert.revokedAt = block.timestamp;
        cert.revokeReason = reason;

        emit CertificateRevoked(certificateId, msg.sender, reason, block.timestamp);
    }

    // ----------------------------------------------------------- verification
    /// @notice Full on-chain record for a certificate ID (status None if not found).
    function verifyCertificate(uint256 certificateId) external view returns (Certificate memory) {
        return certificates[certificateId];
    }

    /// @notice Quick validity check.
    function isValid(uint256 certificateId) external view returns (bool) {
        return certificates[certificateId].status == Status.Valid;
    }

    /// @notice Find a certificate ID from the SHA-256 hash of its file (0 if unknown).
    function getCertificateIdByHash(bytes32 fileHash) external view returns (uint256) {
        return hashToCertificateId[fileHash];
    }

    /// @notice All versions of a certificate, ordered from first to latest.
    function getVersionHistory(uint256 certificateId)
        external
        view
        certificateExists(certificateId)
        returns (uint256[] memory history)
    {
        uint256 first = certificateId;
        while (certificates[first].previousVersion != 0) {
            first = certificates[first].previousVersion;
        }
        uint256 length = 1;
        uint256 cursor = first;
        while (certificates[cursor].nextVersion != 0) {
            cursor = certificates[cursor].nextVersion;
            length++;
        }
        history = new uint256[](length);
        cursor = first;
        for (uint256 i = 0; i < length; i++) {
            history[i] = cursor;
            cursor = certificates[cursor].nextVersion;
        }
    }
}
