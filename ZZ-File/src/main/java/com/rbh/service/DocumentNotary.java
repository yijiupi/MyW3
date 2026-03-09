package com.rbh.service;

import com.rbh.util.function.FileRecordContractFunctions;
import org.web3j.abi.datatypes.Function;
import org.web3j.crypto.Credentials;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.RemoteFunctionCall;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.tx.Contract;
import org.web3j.tx.gas.ContractGasProvider;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;

public final class DocumentNotary extends Contract {

    // 加载合约二进制代码
    private static final String CONTRACT_BINARY = loadContractBinary();

    // 构造函数
    DocumentNotary(String contractAddress, Web3j web3j, Credentials credentials, ContractGasProvider gasProvider) {
        super(CONTRACT_BINARY, contractAddress, web3j, credentials, gasProvider);
    }

    // 加载已部署合约方法
    public static DocumentNotary load(String contractAddress, Web3j web3j, Credentials credentials, ContractGasProvider gasProvider) {
        DocumentNotary documentNotary = new DocumentNotary(contractAddress, web3j, credentials, gasProvider);
        return documentNotary;
    }

    // 加载合约二进制代码的辅助方法
    private static String loadContractBinary() {
        try {
            // 从资源文件加载合约二进制代码
            InputStream inputStream = DocumentNotary.class.getClassLoader()
                    .getResourceAsStream("DocumentNotary.bin");
            if (inputStream != null) {
                return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
            } else {
                throw new RuntimeException("无法找到合约二进制文件 DocumentNotary.bin");
            }
        } catch (Exception e) {
            throw new RuntimeException("加载合约二进制文件时出错: " + e.getMessage(), e);
        }
    }

    // 存储文档哈希方法
    public RemoteFunctionCall<TransactionReceipt> storeDocument(String hash) {
        Function function = FileRecordContractFunctions.createFileRecord(hash, "txt");// 函数的输入参数
        return executeRemoteCallTransaction(function);
    }

    /**
     * 调用合约方法根据索引获取文件记录
     * function getFileRecord(uint256 index) public view returns
     * @param index
     * @return
     */
    public RemoteFunctionCall<List> getFileRecord(long index) {
        Function function = FileRecordContractFunctions.getFileRecord(index);
        return executeRemoteCallSingleValueReturn(function, List.class);
    }

    /**
     * 获取最后一次上链
     * @return
     */
    public RemoteFunctionCall<TransactionReceipt> getLastRecordDetail() {
        // 获取最后一次上链，用任何function都会成功返回
        return executeRemoteCallTransaction(new Function(null, Collections.emptyList(), Collections.emptyList()));
    }

}