package com.rbh.service;

import com.rbh.util.function.ContractDeployer;
import com.rbh.util.function.EventParser;
import org.springframework.stereotype.Service;
import org.web3j.protocol.core.DefaultBlockParameterName;
import org.web3j.protocol.core.methods.response.EthGetBalance;
import org.web3j.protocol.core.methods.response.EthTransaction;
import org.web3j.protocol.core.methods.response.Transaction;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.utils.Convert;

import java.math.BigInteger;
import java.util.List;
import java.util.Optional;

/***
 * 区块链服务类：使用 Web3J 上链
 */
@Service
public class BlockchainService {


    public String storeDocumentHash(String fileHash, String url, String privateKey, String bin, String abi) throws Exception {
        System.out.println("将文件的hash上链：" + fileHash);
        ContractDeployer contractDeployer = new ContractDeployer(url, privateKey, bin, abi);
        // 加载已部署合约
        DocumentNotary contract = contractDeployer.loadContract();
        // 调用合约方法，并send上链
        TransactionReceipt receipt = contract.storeDocument(fileHash).send();
        System.out.println("上联后返回的具体信息："+receipt.toString());

        // 虽然上链成功，但是检查一下合约是否被执行
        List<EventParser.FileRecordCreatedEventResponse> events = EventParser.checkLogsAndEvents(receipt);
        if (events.isEmpty()) {
            System.out.println("没有找到FileRecordCreated事件，可能没有调用到正确的函数");
        } else {
            System.out.println("事件数据: " + events.get(0).getFileHash());
        }
        // 返回交易哈希
        return receipt.getTransactionHash();
    }


    public BigInteger checkBalance(String address, String url) throws Exception {
        ContractDeployer contractDeployer = new ContractDeployer(url, null, null, null);
        // 检查余额
        //EthGetBalance balance = contractDeployer.web3j.ethGetBalance(contractDeployer.credentials.getAddress(), DefaultBlockParameterName.LATEST).send();
        EthGetBalance balance = contractDeployer.web3j.ethGetBalance(address, DefaultBlockParameterName.LATEST).send();
        BigInteger currentBalance = balance.getBalance();

        System.out.println("当前余额: " + currentBalance + " wei");
        System.out.println("当前余额: " + Convert.fromWei(currentBalance.toString(), Convert.Unit.ETHER) + " ETH");

        // 估算交易成本
        BigInteger estimatedGas = BigInteger.valueOf(21_000L); // 基础交易Gas
        BigInteger gasPrice = contractDeployer.web3j.ethGasPrice().send().getGasPrice();
        BigInteger estimatedCost = estimatedGas.multiply(gasPrice);

        System.out.println("预估交易成本: " + estimatedCost + " wei");

        if (currentBalance.compareTo(estimatedCost) < 0) {
            System.out.println("❌ 余额不足，请从水龙头获取测试币");
            System.out.println("您的地址: " + contractDeployer.credentials.getAddress());
        }
        return currentBalance;
        // 如果余额足够，执行交易
        //TransactionReceipt receipt = contract.storeDocument(fileHash).send();
        //System.out.println("交易成功: " + receipt.getTransactionHash());
    }


    public Transaction getTransactionDetails(String transactionHash, String url) throws Exception {
        ContractDeployer contractDeployer = new ContractDeployer(url, null, null, null);
        // 获取交易详情
        EthTransaction transaction = contractDeployer.web3j.ethGetTransactionByHash(transactionHash).send();
        Optional<Transaction> tx = transaction.getTransaction();

        System.out.println("=== 交易分析 ===");
        System.out.println("To地址: " + tx.get().getTo());
        System.out.println("Input Data: " + tx.get().getInput());
        System.out.println("Value: " + tx.get().getValue());

        if (tx.get().getTo() == null) {
            System.out.println("这是一个合约创建交易");
        } else if (tx.get().getInput().equals("0x")) {
            System.out.println("这是一个普通ETH转账");
        } else {
            System.out.println("这是一个合约调用交易");
            try {
                InputDataParser.parseInputData(tx.get().getInput(), tx.get().getTo());
            } catch (Exception e) {
                e.printStackTrace();  // 打印完整堆栈
                throw e;  // 重新抛出，让控制器处理
            }
        }
        return tx.get();
    }
}

