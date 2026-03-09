// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title FileStorage
 * @dev 文件存证合约，支持上传文件哈希、文件名，记录上传者、时间戳，并可转移所有权
 */
contract FileStorage {
    // 文件记录结构体
    struct FileRecord {
        bytes32 fileHash;   // 文件的唯一哈希（如 SHA-256）
        string fileName;    // 文件名或扩展名
        address uploader;   // 原始上传者地址
        uint256 timestamp;  // 上传时间戳（秒）
        address owner;      // 当前所有者（可转让）
    }

    // 通过文件哈希映射到文件记录
    mapping(bytes32 => FileRecord) public files;

    // 按上传者地址存储其上传的所有文件哈希（方便查询）
    mapping(address => bytes32[]) private userUploads;

    // 事件：文件上传成功
    event FileUploaded(
        bytes32 indexed fileHash,
        address indexed uploader,
        address contractAddress,
        uint256 timestamp,
        string fileName
    );

    // 事件：文件所有权转移
    event OwnershipTransferred(bytes32 indexed fileHash, address indexed previousOwner, address indexed newOwner);

    // 修饰符：检查文件是否存在
    modifier fileExists(bytes32 _fileHash) {
        require(files[_fileHash].uploader != address(0), unicode"文件不存在");
        _;
    }

    // 修饰符：仅限文件所有者调用
    modifier onlyOwner(bytes32 _fileHash) {
        require(files[_fileHash].owner == msg.sender, unicode"仅限所有者操作");
        _;
    }

    /**
     * @dev 上传文件存证
     * @param _fileHash 文件的唯一哈希（如 keccak256 或 SHA-256）
     * @param _fileName 文件名或扩展名（如 "document.pdf"）
     */
    function uploadFile(bytes32 _fileHash, string memory _fileName) public {
        require(files[_fileHash].uploader == address(0), unicode"文件哈希已存在");

        FileRecord storage record = files[_fileHash];
        record.fileHash = _fileHash;
        record.fileName = _fileName;
        record.uploader = msg.sender;
        record.timestamp = block.timestamp;
        record.owner = msg.sender;

        userUploads[msg.sender].push(_fileHash);

        emit FileUploaded(_fileHash, msg.sender, address(this), block.timestamp, _fileName);
    }

    /**
     * @dev 获取文件信息
     * @param _fileHash 文件哈希
     * @return 文件记录结构体
     */
    function getFileInfo(bytes32 _fileHash) public view fileExists(_fileHash) returns (FileRecord memory) {
        return files[_fileHash];
    }

    /**
     * @dev 转移文件所有权
     * @param _fileHash 文件哈希
     * @param _newOwner 新所有者地址
     */
    function transferOwnership(bytes32 _fileHash, address _newOwner) public fileExists(_fileHash) onlyOwner(_fileHash) {
        require(_newOwner != address(0), unicode"新所有者地址无效");

        address previousOwner = files[_fileHash].owner;
        files[_fileHash].owner = _newOwner;

        emit OwnershipTransferred(_fileHash, previousOwner, _newOwner);
    }

    /**
     * @dev 查询指定用户上传的所有文件哈希
     * @param _user 用户地址
     * @return 文件哈希数组
     */
    function getUserFiles(address _user) public view returns (bytes32[] memory) {
        return userUploads[_user];
    }

    /**
     * @dev 查询合约部署者（可用于验证）
     */
    function getContractAddress() public view returns (address) {
        return address(this);
    }
}