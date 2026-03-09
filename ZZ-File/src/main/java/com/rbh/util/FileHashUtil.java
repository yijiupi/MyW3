package com.rbh.util;

/**
 * 工具类：计算文件哈希
 */
import java.nio.file.*;
import java.security.*;

public class FileHashUtil {
    public static String sha256(Path filePath) throws Exception {
        byte[] fileData = Files.readAllBytes(filePath);
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] hash = digest.digest(fileData);
        return bytesToHex(hash);
    }

    private static String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
