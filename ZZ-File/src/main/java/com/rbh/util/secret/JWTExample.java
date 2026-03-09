package com.rbh.util.secret;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.interfaces.DecodedJWT;

import java.util.Date;

/**
 * 消息令牌JWT
 */
public class JWTExample {
    public static void main(String[] args) {
        // 一把密钥
        Algorithm ALGORITHM = Algorithm.HMAC256("my-secret-key");

        // JWT生成令牌
        String token = JWT.create()
                .withExpiresAt(new Date(System.currentTimeMillis() + 3600 * 1000))  // 过期时间
                .withIssuer("my-app")
                .withSubject("userId")
                .withClaim("name", "张三")
                .withClaim("role", "admin")
                .withIssuedAt(new Date())
                .sign(ALGORITHM);

        // JWT解析token
        // 1. 创建验证器 - 这里会自动验证签名和过期时间
        JWTVerifier verifier = JWT.require(ALGORITHM)
                .withIssuer("my-app")
                .build();
        // 2. 验证令牌 - 这一步包含了签名验证和声明验证
        DecodedJWT decodedJWT = verifier.verify(token);

        System.out.println("=== JWT解码信息 ===");
        System.out.println("Header: " + decodedJWT.getHeader());
        System.out.println("Payload: " + decodedJWT.getPayload());
        System.out.println("Signature: " + decodedJWT.getSignature());
        System.out.println("算法: " + decodedJWT.getAlgorithm());
        System.out.println("主题: " + decodedJWT.getSubject());
        System.out.println("签发者: " + decodedJWT.getIssuer());
        System.out.println("过期时间: " + decodedJWT.getExpiresAt());
    }
}
