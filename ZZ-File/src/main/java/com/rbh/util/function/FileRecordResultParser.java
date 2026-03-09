package com.rbh.util.function;

import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.Utf8String;
import org.web3j.abi.datatypes.generated.Bytes32;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.utils.Numeric;

import java.math.BigInteger;
import java.util.List;

public class FileRecordResultParser {

    /**
     * 解析 getFileRecord 的结果
     */
    public static FileRecord parseGetFileRecordResult(List<Type> result) {
        if (result == null || result.size() != 5) {
            throw new IllegalArgumentException("getFileRecord 结果格式错误");
        }

        return new FileRecord((Bytes32) result.get(0),    // fileHash
                (Utf8String) result.get(1), // fileType
                (Address) result.get(2),    // sender
                (Address) result.get(3),    // receiver
                (Uint256) result.get(4)     // timestamp
        );
    }

    /**
     * 解析 fileRecords 公共变量的结果
     */
    public static FileRecord parseFileRecordsResult(List<Type> result) {
        // fileRecords 公共变量的返回格式与 getFileRecord 相同
        return parseGetFileRecordResult(result);
    }

    /**
     * 解析 getRecordCount 的结果
     */
    public static BigInteger parseRecordCountResult(List<Type> result) {
        if (result == null || result.size() != 1) {
            throw new IllegalArgumentException("getRecordCount 结果格式错误");
        }

        return ((Uint256) result.get(0)).getValue();
    }

    /**
     * 文件记录数据类
     */
    public static class FileRecord {
        private final Bytes32 fileHash;
        private final Utf8String fileType;
        private final Address sender;
        private final Address receiver;
        private final Uint256 timestamp;

        public FileRecord(Bytes32 fileHash, Utf8String fileType, Address sender, Address receiver, Uint256 timestamp) {
            this.fileHash = fileHash;
            this.fileType = fileType;
            this.sender = sender;
            this.receiver = receiver;
            this.timestamp = timestamp;
        }

        // Getter 方法
        public String getFileHash() {
            return Numeric.toHexString(fileHash.getValue());
        }

        public String getFileType() {
            return fileType.getValue();
        }

        public String getSender() {
            return sender.getValue();
        }

        public String getReceiver() {
            return receiver.getValue();
        }

        public BigInteger getTimestamp() {
            return timestamp.getValue();
        }

        @Override
        public String toString() {
            return String.format("FileRecord{\n" + "  fileHash=%s\n" + "  fileType=%s\n" + "  sender=%s\n" + "  receiver=%s\n" + "  timestamp=%s\n" + "}", getFileHash(), getFileType(), getSender(), getReceiver(), getTimestamp());
        }
    }
}
