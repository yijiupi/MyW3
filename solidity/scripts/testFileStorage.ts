import assert from "node:assert/strict";
import { describe, it, before } from "node:test";
import { network, artifacts } from "hardhat";
import { keccak256, toBytes } from "viem";

// 辅助函数：生成唯一的测试哈希（基于字符串）
function uniqueHash(seed: string): `0x${string}` {
  return keccak256(toBytes(seed));
}

// 测试数据（避免直接使用全局哈希，每个测试组单独生成）
const FILE_NAME_1 = "file1.txt";
const FILE_NAME_2 = "file2.pdf";
const FILE_NAME_3 = "file3.png";
const FAKE_HASH = uniqueHash("nonexistent");

// 全局变量
let publicClient: any;
let walletClients: any[];
let user1: `0x${string}`;
let user2: `0x${string}`;
let newOwner: `0x${string}`;
let contractAddress: `0x${string}`;
let abi: any;

// 部署合约（所有测试前执行一次）
before(async () => {
  const { viem } = await network.connect();
  publicClient = await viem.getPublicClient();
  walletClients = await viem.getWalletClients();

  user1 = walletClients[0].account.address as `0x${string}`;
  user2 = walletClients[1].account.address as `0x${string}`;
  newOwner = walletClients[2].account.address as `0x${string}`;

  const artifact = await artifacts.readArtifact("FileStorage");
  abi = artifact.abi;

  const deployHash = await walletClients[0].deployContract({
    abi,
    bytecode: artifact.bytecode as `0x${string}`,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: deployHash });
  contractAddress = receipt.contractAddress as `0x${string}`;

  console.log("合约已部署至:", contractAddress);
});

// 辅助函数：比较地址（忽略大小写）
function assertAddressEqual(actual: string, expected: string, message?: string) {
  assert.strictEqual(actual.toLowerCase(), expected.toLowerCase(), message);
}

// 辅助函数：读合约
async function readContract(functionName: string, args: any[] = []) {
  return await publicClient.readContract({
    address: contractAddress,
    abi,
    functionName,
    args,
  });
}

// 辅助函数：写合约
async function writeContract(walletClient: any, functionName: string, args: any[] = []) {
  const hash = await walletClient.writeContract({
    address: contractAddress,
    abi,
    functionName,
    args,
  });
  return await publicClient.waitForTransactionReceipt({ hash });
}

describe("FileStorage", () => {
  describe("uploadFile", () => {
    const fileHash = uniqueHash("uploadFile_test_hash");
    const fileName = FILE_NAME_1;

    it("应该成功上传文件并记录正确信息", async () => {
      const receipt = await writeContract(walletClients[0], "uploadFile", [fileHash, fileName]);
      assert.strictEqual(receipt.status, "success");

      const record: any = await readContract("getFileInfo", [fileHash]);
      assert.strictEqual(record.fileHash, fileHash);
      assert.strictEqual(record.fileName, fileName);
      assertAddressEqual(record.uploader, user1);
      assertAddressEqual(record.owner, user1);
      assert.ok(Number(record.timestamp) > 0);

      const userFiles: any = await readContract("getUserFiles", [user1]);
      // 可能还有其他测试上传过，但至少包含这个文件
      const found = (userFiles as string[]).some((h: string) => h === fileHash);
      assert.ok(found, "用户文件列表中应包含刚上传的文件");
    });

    it("重复上传相同哈希应失败", async () => {
      // 使用临时哈希，避免影响其他测试
      const tempHash = uniqueHash("temp_duplicate");
      await writeContract(walletClients[0], "uploadFile", [tempHash, "temp.txt"]);

      await assert.rejects(
        writeContract(walletClients[1], "uploadFile", [tempHash, "temp.txt"]),
        /文件哈希已存在/
      );
    });
  });

  describe("getFileInfo", () => {
    const fileHash = uniqueHash("getFileInfo_test_hash");
    const fileName = FILE_NAME_1;

    before(async () => {
      await writeContract(walletClients[0], "uploadFile", [fileHash, fileName]);
    });

    it("应该正确返回已存在文件的信息", async () => {
      const record: any = await readContract("getFileInfo", [fileHash]);
      assert.strictEqual(record.fileHash, fileHash);
      assert.strictEqual(record.fileName, fileName);
      assertAddressEqual(record.uploader, user1);
      assertAddressEqual(record.owner, user1);
    });

    it("查询不存在的文件应失败", async () => {
      await assert.rejects(
        readContract("getFileInfo", [FAKE_HASH]),
        /文件不存在/
      );
    });
  });

  describe("transferOwnership", () => {
    const fileHash = uniqueHash("transferOwnership_test_hash");
    const fileName = "test.txt";

    before(async () => {
      await writeContract(walletClients[0], "uploadFile", [fileHash, fileName]);
    });

    it("所有者应能成功转移所有权", async () => {
      const receipt = await writeContract(walletClients[0], "transferOwnership", [fileHash, newOwner]);
      assert.strictEqual(receipt.status, "success");

      const record: any = await readContract("getFileInfo", [fileHash]);
      assertAddressEqual(record.owner, newOwner);
    });

    it("非所有者尝试转移所有权应失败", async () => {
      // 将所有权转回 user1 以便测试
      await writeContract(walletClients[2], "transferOwnership", [fileHash, user1]);

      await assert.rejects(
        writeContract(walletClients[1], "transferOwnership", [fileHash, newOwner]),
        /仅限所有者操作/
      );
    });

    it("转移给零地址应失败", async () => {
      // 确保所有权在 user1
      await writeContract(walletClients[0], "transferOwnership", [fileHash, user1]);

      await assert.rejects(
        writeContract(walletClients[0], "transferOwnership", [fileHash, "0x0000000000000000000000000000000000000000"]),
        /新所有者地址无效/
      );
    });

    it("不存在的文件无法转移所有权", async () => {
      await assert.rejects(
        writeContract(walletClients[0], "transferOwnership", [FAKE_HASH, newOwner]),
        /文件不存在/
      );
    });
  });

  describe("getUserFiles", () => {
    const fileHash1 = uniqueHash("getUserFiles_hash1");
    const fileHash2 = uniqueHash("getUserFiles_hash2");
    const fileHash3 = uniqueHash("getUserFiles_hash3");
    const fileName1 = FILE_NAME_1;
    const fileName2 = FILE_NAME_2;
    const fileName3 = FILE_NAME_3;

    it("应返回用户上传的所有文件哈希", async () => {
      // 使用 user2 上传三个文件
      await writeContract(walletClients[1], "uploadFile", [fileHash1, fileName1]);
      await writeContract(walletClients[1], "uploadFile", [fileHash2, fileName2]);
      await writeContract(walletClients[1], "uploadFile", [fileHash3, fileName3]);

      const userFiles: any = await readContract("getUserFiles", [user2]);
      assert.strictEqual(userFiles.length, 3);
      // 由于数组顺序可能不同，这里使用包含检查
      const filesSet = new Set(userFiles.map((h: string) => h.toLowerCase()));
      assert.ok(filesSet.has(fileHash1.toLowerCase()));
      assert.ok(filesSet.has(fileHash2.toLowerCase()));
      assert.ok(filesSet.has(fileHash3.toLowerCase()));
    });

    it("未上传任何文件的用户应返回空数组", async () => {
      const userFiles: any = await readContract("getUserFiles", [newOwner]);
      assert.strictEqual(userFiles.length, 0);
    });
  });

  describe("getContractAddress", () => {
    it("应返回当前合约地址", async () => {
      const address: any = await readContract("getContractAddress", []);
      assertAddressEqual(address, contractAddress);
    });
  });
});