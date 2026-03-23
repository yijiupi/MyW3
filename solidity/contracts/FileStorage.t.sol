// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

import "forge-std/Test.sol";
import "../contracts/FileStorage.sol";

contract FileStorageTest is Test {
    FileStorage public fileStorage;
    address public owner = address(0x1);
    address public user1 = address(0x2);
    address public user2 = address(0x3);
    address public newOwner = address(0x4);

    bytes32 public constant FILE_HASH_1 = keccak256(abi.encodePacked("file1.txt"));
    bytes32 public constant FILE_HASH_2 = keccak256(abi.encodePacked("file2.pdf"));
    bytes32 public constant FILE_HASH_3 = keccak256(abi.encodePacked("file3.png"));
    string public constant FILE_NAME_1 = "file1.txt";
    string public constant FILE_NAME_2 = "file2.pdf";
    string public constant FILE_NAME_3 = "file3.png";

    function setUp() public {
        // 部署合约（使用 owner 作为部署者）
        vm.startPrank(owner);
        fileStorage = new FileStorage();
        vm.stopPrank();
    }

    // 测试上传文件
    function test_UploadFile() public {
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_1, FILE_NAME_1);

        // 验证记录
        FileStorage.FileRecord memory record = fileStorage.getFileInfo(FILE_HASH_1);
        assertEq(record.fileHash, FILE_HASH_1);
        assertEq(record.fileName, FILE_NAME_1);
        assertEq(record.uploader, user1);
        assertEq(record.timestamp, block.timestamp);
        assertEq(record.owner, user1);

        // 验证用户文件列表
        bytes32[] memory userFiles = fileStorage.getUserFiles(user1);
        assertEq(userFiles.length, 1);
        assertEq(userFiles[0], FILE_HASH_1);
    }

    // 测试重复上传失败
    function test_UploadFileDuplicateHash() public {
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_1, FILE_NAME_1);

        vm.expectRevert(bytes(unicode"文件哈希已存在"));
        vm.prank(user2);
        fileStorage.uploadFile(FILE_HASH_1, FILE_NAME_1);
    }

    // 测试获取不存在文件失败
    function test_GetFileInfo_NotFound() public {
        vm.expectRevert(bytes(unicode"文件不存在"));
        fileStorage.getFileInfo(FILE_HASH_1);
    }

    // 测试所有权转移
    function test_TransferOwnership() public {
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_1, FILE_NAME_1);

        vm.prank(user1);
        fileStorage.transferOwnership(FILE_HASH_1, newOwner);

        FileStorage.FileRecord memory record = fileStorage.getFileInfo(FILE_HASH_1);
        assertEq(record.owner, newOwner);
    }

    // 测试非所有者转移失败
    function test_TransferOwnership_NotOwner() public {
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_1, FILE_NAME_1);

        vm.expectRevert(bytes(unicode"仅限所有者操作"));
        vm.prank(user2);
        fileStorage.transferOwnership(FILE_HASH_1, newOwner);
    }

    // 测试转移给零地址失败
    function test_TransferOwnership_InvalidNewOwner() public {
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_1, FILE_NAME_1);

        vm.expectRevert(bytes(unicode"新所有者地址无效"));
        vm.prank(user1);
        fileStorage.transferOwnership(FILE_HASH_1, address(0));
    }

    // 测试多个文件上传后查询用户列表
    function test_GetUserFiles_MultipleUploads() public {
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_1, FILE_NAME_1);
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_2, FILE_NAME_2);
        vm.prank(user1);
        fileStorage.uploadFile(FILE_HASH_3, FILE_NAME_3);

        bytes32[] memory userFiles = fileStorage.getUserFiles(user1);
        assertEq(userFiles.length, 3);
        assertEq(userFiles[0], FILE_HASH_1);
        assertEq(userFiles[1], FILE_HASH_2);
        assertEq(userFiles[2], FILE_HASH_3);
    }

    // 测试空用户列表
    function test_GetUserFiles_Empty() public view {
        bytes32[] memory userFiles = fileStorage.getUserFiles(user1);
        assertEq(userFiles.length, 0);
    }

    // 测试合约地址
    function test_GetContractAddress() public view {
        assertEq(fileStorage.getContractAddress(), address(fileStorage));
    }
}