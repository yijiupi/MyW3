package com.rbh.util.function;

import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.Utf8String;
import org.web3j.abi.datatypes.generated.Bytes32;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.utils.Numeric;

import java.math.BigInteger;
import java.util.Arrays;
import java.util.Collections;

public class FileRecordContractFunctions {

    /**
     * createFileRecord 函数封装
     * function createFileRecord(bytes32 _fileHash, string memory _fileType) public
     */
    public static Function createFileRecord(byte[] fileHash, String fileType) {
        return new Function("createFileRecord", Arrays.asList(new Bytes32(fileHash),      // bytes32 _fileHash
                new Utf8String(fileType)    // string _fileType
        ), Collections.emptyList()  // 没有返回值
        );
    }

    /**
     * 重载方法：使用十六进制字符串作为文件哈希
     */
    public static Function createFileRecord(String fileHashHex, String fileType) {
        // 确保哈希值是有效的 bytes32（64个十六进制字符）
        String cleanHash = fileHashHex.startsWith("0x") ? fileHashHex.substring(2) : fileHashHex;

        if (cleanHash.length() != 64) {
            throw new IllegalArgumentException("文件哈希必须是64个十六进制字符");
        }

        byte[] hashBytes = Numeric.hexStringToByteArray(cleanHash);
        return createFileRecord(hashBytes, fileType);
    }

    /**
     * getRecordCount 函数封装
     * function getRecordCount() public view returns (uint256)
     */
    public static Function getRecordCount() {
        return new Function("getRecordCount", Collections.emptyList(),  // 没有输入参数
                Arrays.asList(new TypeReference<Uint256>() {
                })  // 返回 uint256
        );
    }

    /**
     * getFileRecord 函数封装
     * function getFileRecord(uint256 index) public view returns (
     * bytes32, string memory, address, address, uint256
     * )
     */
    public static Function getFileRecord(BigInteger index) {
        return new Function("getFileRecord", Arrays.asList(new Uint256(index)),  // uint256 index
                Arrays.asList(
                        new TypeReference<Bytes32>() {
                        },    // bytes32 fileHash
                        new TypeReference<Utf8String>() {
                        }, // string fileType
                        new TypeReference<Address>() {
                        },    // address sender
                        new TypeReference<Address>() {
                        },    // address receiver
                        new TypeReference<Uint256>() {
                        }     // uint256 timestamp
                ));
    }

    /**
     * 重载方法：使用 long 类型作为索引
     */
    public static Function getFileRecord(long index) {
        return getFileRecord(BigInteger.valueOf(index));
    }

    /**
     * fileRecords 公共变量访问函数
     * FileInfo[] public fileRecords
     * 对于公共数组变量，Solidity 会自动生成一个获取函数
     */
    public static Function fileRecords(BigInteger index) {
        return new Function("fileRecords", Arrays.asList(new Uint256(index)),
                Arrays.asList(
                        new TypeReference<Bytes32>() {
                        },    // fileHash
                        new TypeReference<Utf8String>() {
                        }, // fileType
                        new TypeReference<Address>() {
                        },    // sender
                        new TypeReference<Address>() {
                        },    // receiver
                        new TypeReference<Uint256>() {
                        }     // timestamp
                ));
    }
}
