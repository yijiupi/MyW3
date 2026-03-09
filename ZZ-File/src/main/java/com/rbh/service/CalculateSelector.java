package com.rbh.service;

import org.web3j.crypto.Hash;
import java.nio.charset.StandardCharsets;

public class CalculateSelector {
    public static void main(String[] args) {
        // 可能的函数签名
        String[] signatures = {
                "storeDocument(string)",
                "verifyDocument(string,uint256)",
                "storeDocument(bytes32)",
                "verifyDocument(bytes32)",
                "getDocument(string)",
                "removeDocument(string)",
                "storeDocument(string)",
                "verifyDocument",
                "sayHello",
                "sayHello",
                "setHelloWorld",
                "setHelloWorld"
        };

        for (String sig : signatures) {
            byte[] hash = Hash.sha3(sig.getBytes(StandardCharsets.UTF_8));
            StringBuilder selector = new StringBuilder();
            for (int i = 0; i < 4; i++) {
                selector.append(String.format("%02x", hash[i]));
            }
            System.out.println(sig + " -> 0x" + selector.toString());
        }
    }
}
