package com.rbh.util.key;

import org.bouncycastle.jce.ECNamedCurveTable;
import org.bouncycastle.jce.spec.ECNamedCurveParameterSpec;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import java.security.*;
import java.util.Base64;

public class BlockchainKeyGenerator {

    static {
        Security.addProvider(new BouncyCastleProvider());
    }

    public static KeyPair generateBitcoinKeyPair() throws Exception {
        ECNamedCurveParameterSpec ecSpec = ECNamedCurveTable.getParameterSpec("secp256k1");
        KeyPairGenerator g = KeyPairGenerator.getInstance("ECDSA", "BC");
        g.initialize(ecSpec, new SecureRandom());
        return g.generateKeyPair();
    }

    public static void main(String[] args) throws Exception {
        KeyPair keyPair = generateBitcoinKeyPair();

        System.out.println("=== 区块链密钥对 ===");
        System.out.println("公钥: " + Base64.getEncoder().encodeToString(keyPair.getPublic().getEncoded()));
        System.out.println("私钥: " + Base64.getEncoder().encodeToString(keyPair.getPrivate().getEncoded()));
    }
}
