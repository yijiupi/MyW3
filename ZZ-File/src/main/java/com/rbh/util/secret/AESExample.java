package com.rbh.util.secret;

import io.netty.handler.codec.base64.Base64Encoder;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.NoSuchPaddingException;
import javax.crypto.SecretKey;
import java.security.InvalidKeyException;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;

/**
 * 一把密钥AES
 */
public class AESExample {
    public static void main(String[] args) {
        try {
            // 生成密钥
            KeyGenerator aes = KeyGenerator.getInstance("AES");
            aes.init(128);
            SecretKey secretKey = aes.generateKey();

            // 加密
            Cipher cipher = Cipher.getInstance("AES");
            cipher.init(Cipher.ENCRYPT_MODE, secretKey);

            byte[] bytes = cipher.doFinal("Aa123456".getBytes());
            String encryptedText = Base64.getEncoder().encodeToString(bytes);
            System.out.println("Aa123456加密后:" + encryptedText);

            // 解密
            cipher.init(Cipher.DECRYPT_MODE, secretKey);
            byte[] bytes1 = cipher.doFinal(Base64.getDecoder().decode(encryptedText));
            System.out.println("Aa123456解密后：" + new String(bytes1));


        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
