package com.rbh.util.secret;

import java.security.*;
import java.util.Base64;

public class DigitalSignatureExample {
    public static void main(String[] args) throws Exception {
        String messageB = "张三";
        String messageA = "李四";

        // 生成RSA密钥对
        KeyPairGenerator keyPairGen = KeyPairGenerator.getInstance("RSA");
        keyPairGen.initialize(2048);
        KeyPair keyPair = keyPairGen.generateKeyPair();
        PrivateKey privateKey = keyPair.getPrivate();
        PublicKey publicKey = keyPair.getPublic();

        // 签名
        Signature signature = Signature.getInstance("SHA256withRSA");
        signature.initSign(privateKey);
        // 给张三发CA证书
        signature.update(messageB.getBytes());
        byte[] digitalSignatureB = signature.sign();
        String signatureTextB = Base64.getEncoder().encodeToString(digitalSignatureB);
        System.out.println("Digital Signature: " + signatureTextB);

        // 给李四发CA证书
        signature.update(messageA.getBytes());
        byte[] digitalSignatureA = signature.sign();
        String signatureTextA = Base64.getEncoder().encodeToString(digitalSignatureA);
        System.out.println("Digital Signature: " + signatureTextA);

        // 验证张三的证书
        signature.initVerify(publicKey);
        signature.update(messageB.getBytes());
        boolean bb = signature.verify(Base64.getDecoder().decode(signatureTextB));
        System.out.println(bb);
        // 验证李四的证书
        signature.initVerify(publicKey);
        signature.update(messageA.getBytes());
        boolean aa = signature.verify(Base64.getDecoder().decode(signatureTextA));
        System.out.println("Signature verified: " + aa);
    }
}