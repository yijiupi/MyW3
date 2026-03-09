package com.rbh.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;
import org.web3j.protocol.core.methods.response.AccessListObject;

import java.util.List;

/**
 * 以太坊交易详情 DTO，用于返回给前端的交易信息。
 * 所有十六进制字段均格式化为以 "0x" 开头的字符串，null 字段将被忽略。
 */
@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class TransactionDTO {

    /**
     * 交易哈希，32 字节数据的 Keccak-256 哈希值，唯一标识一笔交易。
     * 示例：0x6f8850b631cc6d1a4d5e28270acd7c19c60b4786457161380e17677680b9e360
     */
    private String hash;

    /**
     * 发送方地址发起的交易数量（即 nonce），用于防止重放攻击。
     * 值从 0 开始递增，以十六进制字符串表示。
     */
    private String nonce;

    /**
     * 交易所在区块的哈希。若交易尚未被打包（pending 状态），此字段为 null。
     */
    private String blockHash;

    /**
     * 交易所在区块的区块号。若交易 pending，此字段为 null。
     */
    private String blockNumber;

    /**
     * 交易所在的链 ID，用于区分不同以太坊网络（如主网 1，Goerli 5），防止跨链重放攻击。
     * 示例：0x1 （主网）
     */
    private String chainId;

    /**
     * 交易在区块中的索引位置（从 0 开始）。若交易 pending，此字段为 null。
     */
    private String transactionIndex;

    /**
     * 交易的发送方地址（20 字节，EOA 账户）。
     */
    private String from;

    /**
     * 交易的接收方地址。若为合约创建交易，此字段为 null。
     */
    private String to;

    /**
     * 转账的以太币数量，单位为 Wei（1 ETH = 10^18 Wei），十六进制字符串。
     */
    private String value;

    /**
     * 交易的 Gas 价格（Wei），用于 Legacy 交易（type 0）。
     * 对于 EIP-1559 交易，此字段可能为空。
     */
    private String gasPrice;

    /**
     * 交易允许消耗的最大 Gas 量。
     */
    private String gas;

    /**
     * 交易附带的数据。通常用于调用合约函数（包含方法选择器和参数），
     * 或存放合约创建代码。以十六进制字符串表示。
     */
    private String input;

    /**
     * 若交易为合约创建，此字段为所创建合约的地址；否则为 null。
     */
    private String creates;

    /**
     * 从签名中恢复的发送方公钥（65 字节，04 开头），用于验证签名有效性。
     * 通常为 null，除非节点配置了返回公钥。
     */
    private String publicKey;

    /**
     * 交易的原始 RLP（Recursive Length Prefix）编码数据，以十六进制字符串表示。
     */
    private String raw;

    /**
     * ECDSA 签名的 r 分量（32 字节），十六进制字符串。
     */
    private String r;

    /**
     * ECDSA 签名的 s 分量（32 字节），十六进制字符串。
     */
    private String s;

    /**
     * 签名恢复标识符，用于从签名（r, s）中恢复出正确的公钥。
     * 在传统交易中，值为 27 或 28（或通过 EIP-155 计算的链 ID 相关值）；
     * 在新交易类型（EIP-1559, EIP-2930）中，此字段可能被 yParity 取代或设为 0/1。
     * 为了统一格式，此处转换为十六进制字符串（如 "0x1b" 对应 27）。
     */
    private String v;

    /**
     * y 坐标的奇偶性，用于新交易类型（EIP-1559, EIP-2930）的签名恢复。
     * 值为 0 或 1，以十六进制字符串表示（"0x0" 或 "0x1"）。
     */
    private String yParity;

    /**
     * 交易类型：
     * 0x0 - Legacy 传统交易
     * 0x1 - EIP-2930 访问列表交易
     * 0x2 - EIP-1559 动态费用交易
     * 0x3 - EIP-4844 Blob 交易
     */
    private String type;

    /**
     * EIP-1559 交易中，用户愿意支付的每单位 Gas 的最高总费用（基础费 + 优先费），单位 Wei。
     * 对于非 EIP-1559 交易，此字段为 null。
     */
    private String maxFeePerGas;

    /**
     * EIP-1559 交易中，用户愿意支付给矿工的每单位 Gas 的最高优先费（小费），单位 Wei。
     * 对于非 EIP-1559 交易，此字段为 null。
     */
    private String maxPriorityFeePerGas;

    /**
     * EIP-2930 交易中预声明的访问列表，包含交易将访问的地址和存储键，
     * 用于降低某些操作的 Gas 成本。类型为 AccessListObject 的列表。
     */
    private List<AccessListObject> accessList;

    /**
     * EIP-4844 Blob 交易中，用户愿意为每单位 Blob Gas 支付的最高费用，单位 Wei。
     * 仅适用于 Blob 交易，否则为 null。
     */
    private String maxFeePerBlobGas;

    /**
     * EIP-4844 Blob 交易中，每个 Blob 的版本化哈希列表（每个哈希为 32 字节）。
     * 仅适用于 Blob 交易，否则为 null。
     */
    private List<String> blobVersionedHashes;
}