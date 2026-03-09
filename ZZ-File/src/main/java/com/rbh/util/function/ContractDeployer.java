package com.rbh.util.function;

import com.rbh.service.DocumentNotary;
import com.rbh.util.LimitGasProvider;
import com.rbh.util.MaxGasProvider;
import org.web3j.crypto.Credentials;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.protocol.http.HttpService;
import org.web3j.tx.Contract;
import org.web3j.tx.gas.ContractGasProvider;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

public class ContractDeployer {

    final String CONTRACT_ADDRESS_FILE = "contract-address.txt";    // 保存合约地址的文件
    public final Web3j web3j;
    public final Credentials credentials;
    final ContractGasProvider gasProvider;
    final String contractAddress;

    public ContractDeployer(String url, String privateKey, String bin, String abi) {
        web3j = org.web3j.protocol.Web3j.build(new HttpService(url));
        if(privateKey != null){
            credentials = Credentials.create(privateKey);
        }else {
            credentials = null;
        }
        gasProvider = new MaxGasProvider();
        contractAddress = initContractAddress(bin, abi);
    }

    /**
     * 检查合约地址是否存在
     */
    private String loadExistingContractAddress() {
        try {
            java.nio.file.Path path = java.nio.file.Paths.get(CONTRACT_ADDRESS_FILE);
            if (java.nio.file.Files.exists(path)) {
                return new String(java.nio.file.Files.readAllBytes(path)).trim();
            }
        } catch (Exception e) {
            System.out.println("读取合约地址文件失败: " + e.getMessage());
        }
        return null;
    }

    /**
     * 保存合约地址
     */
    public void saveContractAddress(String address) {
        try {
            java.nio.file.Files.write(java.nio.file.Paths.get(CONTRACT_ADDRESS_FILE), address.getBytes());
        } catch (Exception e) {
            System.out.println("保存合约地址失败: " + e.getMessage());
        }
    }

    /**
     * 加载已部署的合约
     */
    public DocumentNotary loadContract() {
        try {
            return DocumentNotary.load(contractAddress, web3j, credentials, new LimitGasProvider());
        } catch (Exception e) {
            throw new RuntimeException("加载合约失败: " + e.getMessage(), e);
        }
    }

    /**
     * 部署合约
     */
    public Map<String, Object> deployContract(String bin, String abi) {
        try {
            System.out.println("开始部署合约...");

            // 加载合约二进制和 ABI
            if(bin == null || abi == null){
                bin = loadContractBinary();
                abi = loadContractABI();
            }

            System.out.println("合约二进制长度: " + bin.length());
            System.out.println("合约 ABI 长度: " + abi.length());

            // 部署合约
            // 注意：这里使用通用的 Contract 类来部署
            DocumentNotary transactionReceipt = Contract.deployRemoteCall(DocumentNotary.class,  // 您的合约类
                    web3j, credentials, gasProvider, bin, abi).send();

            // 从交易回执中获取合约地址
            String contractAddress = transactionReceipt.getContractAddress();

            if (contractAddress == null) {
                throw new RuntimeException("合约部署失败，未获取到合约地址");
            }
            Optional<TransactionReceipt> transactionReceipt1 = transactionReceipt.getTransactionReceipt();
            System.out.println("✅ 合约部署成功！");
            System.out.println("交易哈希: " + transactionReceipt.getTransactionReceipt().get().getTransactionHash());
            System.out.println("合约地址: " + contractAddress);
            System.out.println("Gas 使用量: " + transactionReceipt.getTransactionReceipt().get().getGasUsed());

            // 3. 返回可序列化的结果
            Map<String, Object> result = new HashMap<>();
            result.put("transactionHash", transactionReceipt.getTransactionReceipt().get().getTransactionHash());
            result.put("contractAddress", transactionReceipt.getTransactionReceipt().get().getContractAddress());
            result.put("blockNumber", transactionReceipt.getTransactionReceipt().get().getBlockNumber());
            result.put("from", transactionReceipt.getTransactionReceipt().get().getFrom());

            return result;

        } catch (Exception e) {
            throw new RuntimeException("合约部署失败: " + e.getMessage(), e);
        }
    }

    /**
     * 初始化合约地址
     */
    private String initContractAddress(String bin, String abi) {
        // 检查是否已有部署的合约
        String contractAddress = loadExistingContractAddress();
        if (contractAddress == null) {
            contractAddress = (String) deployContract(bin, abi).get("contractAddress");// 部署新合约，保存新合约
            saveContractAddress(contractAddress);
        }
        System.out.println("使用已部署的合约: " + contractAddress);
        return contractAddress;
    }

    /**
     * 加载合约二进制代码
     */
    private String loadContractBinary() {
        try {
            InputStream inputStream = getClass().getClassLoader().getResourceAsStream("DocumentNotary.bin");
            if (inputStream != null) {
                return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8).trim();
            } else {
                throw new RuntimeException("无法找到合约二进制文件 DocumentNotary.bin");
            }
        } catch (Exception e) {
            throw new RuntimeException("加载合约二进制文件时出错: " + e.getMessage(), e);
        }
    }

    /**
     * 加载合约 ABI
     */
    private String loadContractABI() {
        try {
            InputStream inputStream = getClass().getClassLoader().getResourceAsStream("DocumentNotary.abi");
            if (inputStream != null) {
                return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8).trim();
            } else {
                throw new RuntimeException("无法找到合约 ABI 文件 DocumentNotary.abi");
            }
        } catch (Exception e) {
            throw new RuntimeException("加载合约 ABI 文件时出错: " + e.getMessage(), e);
        }
    }

}
