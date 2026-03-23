import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const FileStorageModule = buildModule("FileStorageModule", (m) => {
  // 部署 FileStorage 合约（无构造函数参数）
  const fileStorage = m.contract("FileStorage");

  return { fileStorage };
});

export default FileStorageModule;