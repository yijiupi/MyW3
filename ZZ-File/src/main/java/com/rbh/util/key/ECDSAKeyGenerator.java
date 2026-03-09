package com.rbh.util.key;

import org.bouncycastle.jce.provider.BouncyCastleProvider;

import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;

public class ECDSAKeyGenerator {

    static {
        // 在 JDK 21 中注册 Bouncy Castle 提供者
        if (Security.getProvider("BC") == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }

    public static void main(String[] args) throws Exception {
        // 生成 ECDSA 密钥对（使用 secp256k1 曲线 - 比特币/以太坊使用）
        // 使用ECDSA算法，并指定曲线为secp256k1
        KeyPair keyPair1 = JDK21Secp256k1Example.generateSecp256k1KeyPair();

        PublicKey publicKey = keyPair1.getPublic();
        PrivateKey privateKey = keyPair1.getPrivate();

        String publicKeyBase64 = Base64.getEncoder().encodeToString(publicKey.getEncoded());
        String privateKeyBase64 = Base64.getEncoder().encodeToString(privateKey.getEncoded());

        System.out.println("=== ECDSA 密钥对 (secp256k1) ===");
        System.out.println("公钥: " + publicKeyBase64);
        System.out.println("私钥: " + privateKeyBase64);
        System.out.println("算法: " + publicKey.getAlgorithm());

        // 获取以太坊格式的地址
        String ethereumAddress = getEthereumAddress(publicKey);
        System.out.println("以太坊地址: " + ethereumAddress);
    }

    public static String getEthereumAddress(PublicKey publicKey) throws Exception {
        // 简化的以太坊地址生成（实际实现更复杂）
        byte[] publicKeyBytes = publicKey.getEncoded();
        // 这里只是示例，实际需要 Keccak-256 哈希等步骤
        return "0x" + Base64.getEncoder().encodeToString(publicKeyBytes).substring(0, 40);
    }
}
