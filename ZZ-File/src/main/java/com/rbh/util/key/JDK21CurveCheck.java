package com.rbh.util.key;

import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.util.Set;

public class JDK21CurveCheck {

    public static void checkSupportedCurves() {
        try {
            System.out.println("=== JDK 21 曲线支持检查 ===");

            // 获取所有安全提供者
            Provider[] providers = Security.getProviders();
            for (Provider provider : providers) {
                System.out.println("提供者: " + provider.getName());

                Set<Provider.Service> services = provider.getServices();
                for (Provider.Service service : services) {
                    if ("KeyPairGenerator".equals(service.getType()) &&
                            "EC".equals(service.getAlgorithm())) {
                        System.out.println("  - EC KeyPairGenerator 支持");
                    }
                }
            }

            // 测试常见曲线
            String[] curvesToTest = {
                    "secp256r1", "secp384r1", "secp521r1",  // 通常支持
                    "secp256k1"                             // 可能不支持
            };

            KeyPairGenerator keyGen = KeyPairGenerator.getInstance("EC");
            for (String curve : curvesToTest) {
                try {
                    ECGenParameterSpec ecSpec = new ECGenParameterSpec(curve);
                    keyGen.initialize(ecSpec);
                    System.out.println("✅ 支持曲线: " + curve);
                } catch (InvalidAlgorithmParameterException e) {
                    System.out.println("❌ 不支持曲线: " + curve + " - " + e.getMessage());
                }
            }

        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    public static void main(String[] args) {
        checkSupportedCurves();
    }
}