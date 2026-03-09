package com.rbh.util.secret;

import java.security.MessageDigest;
import java.util.Base64;

/**
 * 单向哈希sh256
 */
public class HashExample {
    public static void main(String[] args) throws Exception {
        String plainText = "Hello, World!";

        // MD5
        MessageDigest md5 = MessageDigest.getInstance("MD5");
        byte[] md5Hash = md5.digest(plainText.getBytes());
        String md5HashText = Base64.getEncoder().encodeToString(md5Hash);
        System.out.println("MD5: " + md5HashText);

        // SHA256
        MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
        byte[] sha256Hash = sha256.digest(plainText.getBytes());
        String sha256HashText = Base64.getEncoder().encodeToString(sha256Hash);
        System.out.println("SHA256: " + sha256HashText);
    }
}
