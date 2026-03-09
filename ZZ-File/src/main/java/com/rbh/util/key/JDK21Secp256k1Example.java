package com.rbh.util.key;

import org.bouncycastle.jce.ECNamedCurveTable;
import org.bouncycastle.jce.spec.ECNamedCurveParameterSpec;
import org.bouncycastle.jce.provider.BouncyCastleProvider;

import java.security.*;
import java.util.Base64;

/**
 *
 */
public class JDK21Secp256k1Example {

    static {
        // 在 JDK 21 中注册 Bouncy Castle 提供者
        if (Security.getProvider("BC") == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }

    public static KeyPair generateSecp256k1KeyPair() throws Exception {
        // 使用 Bouncy Castle 的曲线表
        ECNamedCurveParameterSpec ecSpec = ECNamedCurveTable.getParameterSpec("secp256k1");

        KeyPairGenerator keyPairGenerator = KeyPairGenerator.getInstance("ECDSA", "BC");
        keyPairGenerator.initialize(ecSpec, new SecureRandom());

        return keyPairGenerator.generateKeyPair();
    }

    public static void main(String[] args) throws Exception {
        System.out.println("Java 版本: " + System.getProperty("java.version"));
        System.out.println("Java 供应商: " + System.getProperty("java.vendor"));

        try {
            KeyPair keyPair = generateSecp256k1KeyPair();

            System.out.println("✅ 成功生成 secp256k1 密钥对");
            System.out.println("公钥: " + Base64.getEncoder().encodeToString(keyPair.getPublic().getEncoded()));
            System.out.println("私钥: " + Base64.getEncoder().encodeToString(keyPair.getPrivate().getEncoded()));
            System.out.println("算法: " + keyPair.getPublic().getAlgorithm());

        } catch (Exception e) {
            System.err.println("❌ 生成密钥对失败: " + e.getMessage());
            e.printStackTrace();
        }
    }
}
