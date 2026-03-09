package com.rbh.util;

import com.fasterxml.jackson.databind.ObjectMapper; // 需要Jackson库
import org.bouncycastle.jce.ECNamedCurveTable;
import org.bouncycastle.jce.spec.ECNamedCurveParameterSpec;
import org.bouncycastle.math.ec.ECPoint;

import java.math.BigInteger;
import java.security.MessageDigest;
import java.security.SecureRandom;

/**
 * 一个基于Schnorr身份协议的零知识证明简单实现。
 * 证明者向验证者证明其拥有私钥s（满足公钥V = s * G），而不泄露s。
 */
public class SimpleSchnorrZKProof {

    // 使用比特币使用的secp256k1曲线参数，这是一个标准椭圆曲线
    private static final ECNamedCurveParameterSpec CURVE_SECP = ECNamedCurveTable.getParameterSpec("secp256k1");
    // 曲线的阶n，这是一个非常大的素数，所有标量运算都模n
    private static final BigInteger CURVE_N = CURVE_SECP.getN();
    // 椭圆曲线的基点G
    private static final ECPoint BASE_POINT_G = CURVE_SECP.getG();
    // 安全的随机数生成器
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    /**
     * 生成密钥对
     * @return 一个包含私钥（BigInteger）和公钥（ECPoint）的数组
     */
    public static Object[] generateKeyPair() {
        // 私钥s：在1到曲线阶n-1之间随机选择一个整数随机G
            BigInteger privateKey = new BigInteger(CURVE_N.bitLength(), SECURE_RANDOM)
                .mod(CURVE_N.subtract(BigInteger.ONE))
                .add(BigInteger.ONE);
        // 公钥V = s * G (椭圆曲线上的点乘)
        ECPoint publicKey = BASE_POINT_G.multiply(privateKey);
        return new Object[]{privateKey, publicKey};
    }

    /**
     * 证明者：生成零知识证明
     * @param privateKey 证明者的私钥s
     * @param publicKey 证明者的公钥V
     * @return 证明对象，包含承诺R和响应s
     */
    public static ZKProof generateProof(BigInteger privateKey, ECPoint publicKey) throws Exception {
        // 1. 承诺阶段 (Commitment)
        // 随机数r，同样在1到n-1之间。这个值在一次证明后必须丢弃。
        BigInteger r = new BigInteger(CURVE_N.bitLength(), SECURE_RANDOM)
                .mod(CURVE_N.subtract(BigInteger.ONE))
                .add(BigInteger.ONE);// CURVE_N是阶，如果取到0无穷远点的化需要加1
        // 计算承诺 C1 = r * G  // 加密点C1
        ECPoint C1 = BASE_POINT_G.multiply(r);

        // 2. 挑战阶段 (Challenge) - 模拟非交互式，使用哈希函数
        // 挑战c = H(G, V, R)。将点转换为字节进行哈希。
        BigInteger challenge = hashToBigInteger(BASE_POINT_G, publicKey, C1);

        // 3. 响应阶段 (Response)
        // 计算响应 C2 = r + c * privateKey (模n)
        // 这是整个协议的核心，将秘密私钥与随机数在挑战的“掩盖”下结合起来
        BigInteger C2 = r.add(challenge.multiply(privateKey)).mod(CURVE_N);

        return new ZKProof(C1, C2);
    }

    /**
     * 验证者：验证零知识证明
     * @param publicKey 证明者声称的公钥V
     * @param proof 证明者提供的证明(R, s)
     * @return 验证是否通过
     */
    public static boolean verifyProof(ECPoint publicKey, ZKProof proof) throws Exception {
        // 重新计算挑战c (验证者必须用与证明者相同的数据和方式计算)
        BigInteger challenge = hashToBigInteger(BASE_POINT_G, publicKey, proof.getCommitmentR());

        // 验证方程：s * G == R + c * V
        // 左边：计算 s * G
        ECPoint leftSide = BASE_POINT_G.multiply(proof.getResponseS());
        // 右边：计算 R + c * V
        ECPoint rightSide = proof.getCommitmentR().add(publicKey.multiply(challenge));

        // 在椭圆曲线群中比较两个点是否相等
        return leftSide.equals(rightSide);
    }

    /**
     * 辅助函数：将椭圆曲线点等数据哈希为一个BigInteger（模拟挑战c）
     */
    private static BigInteger hashToBigInteger(ECPoint... points) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        for (ECPoint point : points) {
            // 将点的压缩表示（一种高效的序列化格式）进行哈希
            digest.update(point.getEncoded(true));
        }
        // 将哈希结果转换为一个整数，并模n以确保在域内
        return new BigInteger(1, digest.digest()).mod(CURVE_N);
    }

    /**
     * 简单的数据结构，用于封装证明
     */
    public static class ZKProof {
        private final ECPoint commitmentR;
        private final BigInteger responseS;

        public ZKProof(ECPoint commitmentR, BigInteger responseS) {
            this.commitmentR = commitmentR;
            this.responseS = responseS;
        }
        public ECPoint getCommitmentR() { return commitmentR; }
        public BigInteger getResponseS() { return responseS; }
    }

    // ============== 主函数：演示整个流程 ==============
    public static void main(String[] args) {
        try {
            System.out.println("=== Schnorr 零知识证明演示 ===");
            System.out.println("曲线: secp256k1");
            System.out.println("----------------------------");

            // 1. 证明者生成密钥对
            Object[] keyPair = generateKeyPair();
            BigInteger privateKey = (BigInteger) keyPair[0];
            ECPoint publicKey = (ECPoint) keyPair[1];
            System.out.println("1. 密钥对已生成。");
            System.out.println("   私钥 s (保密): " + privateKey.toString(16).substring(0, 16) + "...");
            System.out.println("   公钥 V (公开): (已计算)");

            // 2. 证明者生成证明
            ZKProof proof = generateProof(privateKey, publicKey);
            System.out.println("\n2. 证明者生成证明。");
            System.out.println("   随机承诺 R (公开): (已计算)");
            System.out.println("   响应 s (公开): " + proof.getResponseS().toString(16).substring(0, 16) + "...");

            // 3. 验证者验证证明
            boolean isValid = verifyProof(publicKey, proof);
            System.out.println("\n3. 验证者验证证明...");
            System.out.println("   验证结果: " + (isValid ? "✅ 成功！验证者确信证明者拥有私钥s，且未看到s。" : "❌ 失败！"));

            // 4. 演示安全性：用一个错误的公钥进行验证（应该失败）
            System.out.println("\n4. 安全性演示：使用一个错误的公钥进行验证...");
            // 生成另一个随机公钥
            Object[] wrongKeyPair = generateKeyPair();
            ECPoint wrongPublicKey = (ECPoint) wrongKeyPair[1];
            boolean isWrongValid = verifyProof(wrongPublicKey, proof);
            System.out.println("   验证结果: " + (!isWrongValid ? "✅ 正确失败。证明对错误公钥无效。" : "❌ 意外成功，协议有严重漏洞！"));

        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
