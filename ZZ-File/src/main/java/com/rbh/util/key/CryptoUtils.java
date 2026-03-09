package com.rbh.util.key;

import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

public class CryptoUtils {

    public enum KeyAlgorithm {
        RSA_2048("RSA", 2048),
        RSA_4096("RSA", 4096),
        //ECDSA_SECP256K1("EC", "secp256k1"),   在java21中不可使用
        ECDSA_SECP256R1("EC", "secp256r1");

        private final String algorithm;
        private final Object parameter;

        KeyAlgorithm(String algorithm, Object parameter) {
            this.algorithm = algorithm;
            this.parameter = parameter;
        }
    }

    /**
     * 生成密钥对
     */
    public static KeyPair generateKeyPair(KeyAlgorithm keyAlgorithm) throws Exception {
        KeyPairGenerator keyPairGenerator = KeyPairGenerator.getInstance(keyAlgorithm.algorithm);

        if (keyAlgorithm.parameter instanceof Integer) {
            keyPairGenerator.initialize((Integer) keyAlgorithm.parameter);
        } else if (keyAlgorithm.parameter instanceof String) {
            ECGenParameterSpec ecSpec = new ECGenParameterSpec((String) keyAlgorithm.parameter);
            keyPairGenerator.initialize(ecSpec);
        }

        return keyPairGenerator.generateKeyPair();
    }

    /**
     * 从 Base64 字符串还原公钥
     */
    public static PublicKey restorePublicKey(String base64PublicKey, String algorithm) throws Exception {
        byte[] keyBytes = Base64.getDecoder().decode(base64PublicKey);
        X509EncodedKeySpec keySpec = new X509EncodedKeySpec(keyBytes);
        KeyFactory keyFactory = KeyFactory.getInstance(algorithm);
        return keyFactory.generatePublic(keySpec);
    }

    /**
     * 从 Base64 字符串还原私钥
     */
    public static PrivateKey restorePrivateKey(String base64PrivateKey, String algorithm) throws Exception {
        byte[] keyBytes = Base64.getDecoder().decode(base64PrivateKey);
        PKCS8EncodedKeySpec keySpec = new PKCS8EncodedKeySpec(keyBytes);
        KeyFactory keyFactory = KeyFactory.getInstance(algorithm);
        return keyFactory.generatePrivate(keySpec);
    }

    /**
     * 密钥对信息
     */
    public static class KeyPairInfo {
        public final String publicKeyBase64;
        public final String privateKeyBase64;
        public final String algorithm;

        public KeyPairInfo(KeyPair keyPair) {
            this.publicKeyBase64 = Base64.getEncoder().encodeToString(keyPair.getPublic().getEncoded());
            this.privateKeyBase64 = Base64.getEncoder().encodeToString(keyPair.getPrivate().getEncoded());
            this.algorithm = keyPair.getPublic().getAlgorithm();
        }

        public void printInfo() {
            System.out.println("算法: " + algorithm);
            System.out.println("公钥: " + publicKeyBase64);
            System.out.println("私钥: " + privateKeyBase64);
        }
    }

    // 使用示例
    public static void main(String[] args) throws Exception {
        System.out.println("=== 生成不同算法的密钥对 ===");

        // 生成 RSA 2048 密钥对
        KeyPair rsaKeyPair = generateKeyPair(KeyAlgorithm.RSA_2048);
        KeyPairInfo rsaInfo = new KeyPairInfo(rsaKeyPair);
        System.out.println("\n1. RSA 2048:");
        rsaInfo.printInfo();

        // 生成 ECDSA secp256k1 密钥对（区块链常用） java21不可以用secp256k1
        KeyPair ecdsaKeyPair = generateKeyPair(KeyAlgorithm.ECDSA_SECP256R1);
        KeyPairInfo ecdsaInfo = new KeyPairInfo(ecdsaKeyPair);
        System.out.println("\n2. ECDSA secp256k1:");
        ecdsaInfo.printInfo();

        // 测试密钥还原
        System.out.println("\n3. 密钥还原测试:");
        PublicKey restoredPublicKey = restorePublicKey(ecdsaInfo.publicKeyBase64, "EC");
        PrivateKey restoredPrivateKey = restorePrivateKey(ecdsaInfo.privateKeyBase64, "EC");
        System.out.println("公钥还原: " + (restoredPublicKey != null ? "成功" : "失败"));
        System.out.println("私钥还原: " + (restoredPrivateKey != null ? "成功" : "失败"));
    }
}
