package com.rbh.util.function;


import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.FunctionReturnDecoder;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.Type;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.DefaultBlockParameterName;
import org.web3j.protocol.core.methods.request.Transaction;
import org.web3j.protocol.core.methods.response.EthCall;
import org.web3j.protocol.http.HttpService;

import java.math.BigInteger;
import java.util.List;

public class FileRecordContractExample {

    private final Web3j web3j;
    private final String contractAddress;

    public FileRecordContractExample(String rpcUrl, String contractAddress) {
        this.web3j = Web3j.build(new HttpService(rpcUrl));
        this.contractAddress = contractAddress;
    }

    public static void main(String[] args) {
        // 使用示例
        FileRecordContractExample example = new FileRecordContractExample(
                "https://sepolia.infura.io/v3/4cc72eef0abb48ae9ededaebbb39bd3f",
                "0x0FB6BA0693411cdad253B86D9052dFE014189958");

        try {
            // 测试获取记录数量
            BigInteger count = example.getRecordCount();
            System.out.println("记录数量: " + count);

            // 如果有记录，获取第一条记录
            if (count.compareTo(BigInteger.ZERO) > 0) {
                FileRecordResultParser.FileRecord record = example.getFileRecord(0);
                System.out.println("第一条记录: " + record);
            }

            // 测试创建记录（只是生成调用数据，不实际发送）
            example.createFileRecordExample("7d1a54127b222502f5b79b5fb0803061152a44f92b37e23c6527baf665d4da9a", "pdf");

        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    /**
     * 调用视图函数（不会修改状态）
     */
    public List<Type> callViewFunction(org.web3j.abi.datatypes.Function function) throws Exception {
        String encodedFunction = FunctionEncoder.encode(function);

        Transaction transaction = org.web3j.protocol.core.methods.request.Transaction.createEthCallTransaction(null, // from address (可以为空)
                contractAddress, encodedFunction);

        EthCall response = web3j.ethCall(transaction, DefaultBlockParameterName.LATEST).send();

        if (response.hasError()) {
            throw new RuntimeException("合约调用失败: " + response.getError().getMessage());
        }

        String value = response.getValue();
        if (value == null || value.equals("0x")) {
            throw new RuntimeException("合约返回空值");
        }

        return FunctionReturnDecoder.decode(value, function.getOutputParameters());
    }

    /**
     * 示例：获取记录数量
     */
    public BigInteger getRecordCount() throws Exception {
        Function function = FileRecordContractFunctions.getRecordCount();
        List<Type> result = callViewFunction(function);
        return FileRecordResultParser.parseRecordCountResult(result);
    }

    /**
     * 示例：获取特定索引的文件记录
     */
    public FileRecordResultParser.FileRecord getFileRecord(long index) throws Exception {
        Function function = FileRecordContractFunctions.getFileRecord(index);
        List<Type> result = callViewFunction(function);
        return FileRecordResultParser.parseGetFileRecordResult(result);
    }

    /**
     * 示例：获取所有文件记录
     */
    public void getAllFileRecords() throws Exception {
        BigInteger count = getRecordCount();
        System.out.println("总记录数: " + count);

        for (int i = 0; i < count.intValue(); i++) {
            try {
                FileRecordResultParser.FileRecord record = getFileRecord(i);
                System.out.println("记录 " + i + ": " + record);
            } catch (Exception e) {
                System.out.println("获取记录 " + i + " 失败: " + e.getMessage());
            }
        }
    }

    /**
     * 示例：创建文件记录（需要发送交易）
     * 注意：这个方法需要账户和私钥来签名交易
     */
    public void createFileRecordExample(String fileHashHex, String fileType) {
        try {
            // 创建函数调用
            Function function = FileRecordContractFunctions.createFileRecord(fileHashHex, fileType);

            String encodedFunction = FunctionEncoder.encode(function);

            System.out.println("要调用的函数: " + function.getName());
            System.out.println("编码后的数据: " + encodedFunction);
            System.out.println("文件哈希: " + fileHashHex);
            System.out.println("文件类型: " + fileType);

            // 在实际使用中，这里需要发送签名交易
            // 可以使用 Web3j 的 Contract 类或手动构建交易

        } catch (Exception e) {
            System.err.println("创建文件记录失败: " + e.getMessage());
            e.printStackTrace();
        }
    }
}
