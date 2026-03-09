package com.rbh.util;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.bouncycastle.jce.ECNamedCurveTable;
import org.bouncycastle.jce.spec.ECNamedCurveParameterSpec;
import org.bouncycastle.math.ec.ECPoint;

import java.math.BigInteger;
import java.security.MessageDigest;
import java.security.SecureRandom;

public class SimplePolicyDemo {
    // 使用比特币使用的secp256k1曲线参数，这是一个标准椭圆曲线
    private static final ECNamedCurveParameterSpec CURVE_SECP = ECNamedCurveTable.getParameterSpec("secp256k1");
    // 曲线的阶n，这是一个非常大的素数，所有标量运算都模n
    private static final BigInteger CURVE_N = CURVE_SECP.getN();
    // 椭圆曲线的基点G
    private static final ECPoint BASE_POINT_G = CURVE_SECP.getG();
    // 安全的随机数生成器
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    public static void main(String[] args) throws Exception {
        System.out.println("=== Schnorr策略验证演示 ===\n");

        // 1. 生成用户密钥对
        Object[] keyPair = generateKeyPair();
        BigInteger userPrivateKey = (BigInteger) keyPair[0];
        ECPoint userPublicKey = (ECPoint) keyPair[1];

        System.out.println("私钥长度: " + userPrivateKey.bitLength() + " bits");
        System.out.println("公钥点: (" +
                userPublicKey.getXCoord().toBigInteger().toString(16) + "..., " +
                userPublicKey.getYCoord().toBigInteger().toString(16).substring(0, 16) + "...)");

        // 2. 用户创建自己的身份凭证
        IdCredential credential = new IdCredential();
        credential.setCity("北京市");
        credential.setBirthYear(2001);

        // 3. 用户使用私钥对凭证进行签名
        SchnorrSignature signature = signWithCredential(userPrivateKey, userPublicKey, credential);
        byte[] message = credential.toMessageBytes(); // 原始消息

        System.out.println("\n用户凭证已签名");
        System.out.println("户籍城市: " + credential.getCity());
        System.out.println("出生年份: " + credential.getBirthYear());
        System.out.println("承诺点R.x: " + signature.R.getXCoord().toBigInteger().toString(16).substring(0, 16) + "...");
        System.out.println("响应值s: " + signature.s.toString(16).substring(0, 16) + "...");

        // 4. 验证环节（模拟不同日期）
        System.out.println("\n=== 策略验证 ===");

        // 日期1: 检查北京户籍
        String date1 = "20231027";
        boolean pass1 = verifyWithPolicy(signature, userPublicKey, message, date1);
        System.out.println(date1 + " (北京户籍日): " + (pass1 ? "✅ 通过" : "❌ 拒绝"));

        // 日期2: 检查2000年后出生
        String date2 = "20231028";
        boolean pass2 = verifyWithPolicy(signature, userPublicKey, message, date2);
        System.out.println(date2 + " (00后日): " + (pass2 ? "✅ 通过" : "❌ 拒绝"));

        // 日期3: 模拟不满足条件
        String date3 = "20231029"; // 假设这天检查上海户籍
        boolean pass3 = verifyWithPolicy(signature, userPublicKey, message, date3);
        System.out.println(date3 + " (上海户籍日): " + (pass3 ? "✅ 通过" : "❌ 拒绝"));

        // 5. 验证一个不符合条件的用户
        System.out.println("\n=== 测试不符合条件的用户 ===");
        IdCredential invalidCredential = new IdCredential();
        invalidCredential.setCity("上海市"); // 不是北京
        invalidCredential.setBirthYear(1999); // 不是2000年后

        SchnorrSignature invalidSig = signWithCredential(userPrivateKey, userPublicKey, invalidCredential);
        byte[] invalidMessage = invalidCredential.toMessageBytes();

        boolean invalidPass1 = verifyWithPolicy(invalidSig, userPublicKey, invalidMessage, date1);
        System.out.println("上海用户在北京户籍日: " + (invalidPass1 ? "✅ 通过" : "❌ 拒绝"));

        boolean invalidPass2 = verifyWithPolicy(invalidSig, userPublicKey, invalidMessage, date2);
        System.out.println("1999年用户在00后日: " + (invalidPass2 ? "✅ 通过" : "❌ 拒绝"));
    }

    /**
     * Schnorr签名类，包含承诺点R和响应值s
     */
    public static class SchnorrSignature {
        public final ECPoint R; // 承诺点
        public final BigInteger s; // 响应值

        public SchnorrSignature(ECPoint R, BigInteger s) {
            this.R = R;
            this.s = s;
        }
    }

    /**
     * 生成密钥对
     * @return 一个包含私钥（BigInteger）和公钥（ECPoint）的数组
     */
    public static Object[] generateKeyPair() {
        // 私钥s：在1到曲线阶n-1之间随机选择一个整数
        BigInteger privateKey;
        do {
            privateKey = new BigInteger(CURVE_N.bitLength(), SECURE_RANDOM);
        } while (privateKey.compareTo(CURVE_N) >= 0 || privateKey.equals(BigInteger.ZERO));

        // 公钥V = s * G (椭圆曲线上的点乘)
        ECPoint publicKey = BASE_POINT_G.multiply(privateKey);
        return new Object[]{privateKey, publicKey};
    }

    public static class IdCredential {
        private String city;      // 户籍城市，如 "北京市"
        private int birthYear;    // 出生年份，如 2001

        // 将凭证对象序列化为JSON字符串，作为签名的message
        public byte[] toMessageBytes() throws Exception {
            ObjectMapper mapper = new ObjectMapper();
            return mapper.writeValueAsBytes(this);
        }

        // 从message字节数组反序列化回凭证对象
        public static IdCredential fromMessageBytes(byte[] message) throws Exception {
            ObjectMapper mapper = new ObjectMapper();
            return mapper.readValue(message, IdCredential.class);
        }

        // Getter 和 Setter
        public String getCity() { return city; }
        public void setCity(String city) { this.city = city; }
        public int getBirthYear() { return birthYear; }
        public void setBirthYear(int birthYear) { this.birthYear = birthYear; }
    }

    /**
     * 生成签名（包含身份信息）
     * @param privateKey 签名者私钥
     * @param publicKey  签名者公钥
     * @param credential 身份凭证对象
     * @return Schnorr签名 (R, s)
     */
    public static SchnorrSignature signWithCredential(BigInteger privateKey,
                                                      ECPoint publicKey,
                                                      IdCredential credential) throws Exception {
        // 1. 将身份凭证转为消息字节
        byte[] message = credential.toMessageBytes();

        // 2. 生成随机数 r, 同样在1到n-1之间。这个值在一次证明后必须丢弃。
        BigInteger r = new BigInteger(CURVE_N.bitLength(), SECURE_RANDOM)
                .mod(CURVE_N.subtract(BigInteger.ONE))
                .add(BigInteger.ONE);// CURVE_N是阶，如果取到0无穷远点的化需要加1

        // 计算承诺 C1 = r * G  // 加密点C1
        ECPoint C1 = BASE_POINT_G.multiply(r);

        // 4. 计算挑战 e = H(C1 || publicKey || message)
        BigInteger e = computeChallenge(C1, publicKey, message);

        // 5. 计算签名 C2 = r + e * privateKey mod n
        BigInteger C2 = r.add(e.multiply(privateKey)).mod(CURVE_N);

        return new SchnorrSignature(C1, C2);
    }

    /**
     * 验证签名和身份策略
     * @param signature  Schnorr签名
     * @param publicKey  签名者公钥
     * @param message    原始消息字节
     * @param policyDate 策略日期，如 "20231027"
     * @return 是否通过验证
     */
    public static boolean verifyWithPolicy(SchnorrSignature signature,
                                           ECPoint publicKey,
                                           byte[] message,
                                           String policyDate) throws Exception {
        // ========== 1. Schnorr签名验证 ==========
        ECPoint C1 = signature.R;
        BigInteger C2 = signature.s;

        // 重新计算挑战 e
        BigInteger e = computeChallenge(C1, publicKey, message);

        // 计算等式左边：left = C2 * G
        ECPoint left = BASE_POINT_G.multiply(C2);

        // 计算等式右边：right = R + e * publicKey
        ECPoint right = C1.add(publicKey.multiply(e));

        // 验证 left == right
        if (!left.equals(right)) {
            System.out.println("❌ Schnorr签名验证失败");
            return false;
        }

        System.out.println("✅ Schnorr签名验证成功");

        // ========== 2. 策略验证 ==========
        // 反序列化消息获取身份凭证
        IdCredential credential = IdCredential.fromMessageBytes(message);

        // 根据policyDate应用不同策略
        if ("20231027".equals(policyDate)) {
            // 检查是否为北京户籍
            boolean isBeijing = "北京市".equals(credential.getCity());
            System.out.println("  策略检查: 北京户籍 = " + isBeijing);
            return isBeijing;
        }
        else if ("20231028".equals(policyDate)) {
            // 检查是否2000年后出生
            boolean isAfter2000 = credential.getBirthYear() > 2000;
            System.out.println("  策略检查: 出生年份 " + credential.getBirthYear() +
                    " > 2000 = " + isAfter2000);
            return isAfter2000;
        }
        else if ("20231029".equals(policyDate)) {
            // 假设这天检查上海户籍
            boolean isShanghai = "上海市".equals(credential.getCity());
            System.out.println("  策略检查: 上海户籍 = " + isShanghai);
            return isShanghai;
        }

        System.out.println("❌ 未知的策略日期: " + policyDate);
        return false;
    }

    /**
     * 计算挑战值 e = H(R || publicKey || message)
     */
    public static BigInteger computeChallenge(ECPoint R, ECPoint publicKey, byte[] message) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            // 将R点编码为字节（使用非压缩格式）
            byte[] rBytes = R.getEncoded(false);

            // 将公钥编码为字节
            byte[] pubKeyBytes = publicKey.getEncoded(false);

            // 按顺序哈希：R || publicKey || message
            digest.update(rBytes);
            digest.update(pubKeyBytes);
            digest.update(message);

            byte[] hash = digest.digest();
            BigInteger challenge = new BigInteger(1, hash);

            // 取模到 [0, n-1]
            return challenge.mod(CURVE_N);
        } catch (Exception e) {
            throw new RuntimeException("计算挑战失败", e);
        }
    }

    /**
     * 生成随机标量 (1 <= k < n)
     */
    public static BigInteger generateRandomScalar() {
        BigInteger k;
        do {
            k = new BigInteger(CURVE_N.bitLength(), SECURE_RANDOM);
        } while (k.compareTo(CURVE_N) >= 0 || k.equals(BigInteger.ZERO));
        return k;
    }
}