package com.rbh.example;

import java.security.MessageDigest;
import java.math.BigInteger;

public class CryptoHashExample {
    public static void main(String[] args) throws Exception {
        int number = 12345;

        // 方法1：加密哈希返回字节数组
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        md.update(intToBytes(number));
        byte[] hashBytes = md.digest();  // 32字节的数组

        // 方法2：但可以转换为整数（大整数）
        BigInteger hashInt = new BigInteger(1, hashBytes);
        System.out.println("作为大整数: " + hashInt);

        // 方法3：或转换为普通整数（会丢失精度）
        int truncatedHash = hashInt.intValue();  // 只取低32位
    }

    private static byte[] intToBytes(int value) {
        return new byte[] {
                (byte)(value >> 24),
                (byte)(value >> 16),
                (byte)(value >> 8),
                (byte)value
        };
    }
}
