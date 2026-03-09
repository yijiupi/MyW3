package com.rbh.service;

import org.web3j.abi.FunctionReturnDecoder;
import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Type;

import java.util.HexFormat;
import java.util.List;

public class InputDataParser {

    public static void parseInputData(String inputData, String contractAddress) {
        System.out.println("=== 手动解析Input Data ===");
        System.out.println("合约地址: " + contractAddress);
        System.out.println("Input Data: " + inputData);

        if (inputData == null || inputData.equals("0x")) {
            System.out.println("这是一个普通转账交易");
            return;
        }

        try {
            // 提取函数选择器（前10个字符，包含0x）
            String functionSelector = inputData.length() >= 10 ?
                    inputData.substring(0, 10) : inputData;

            System.out.println("函数选择器: " + functionSelector);

            // 根据你的合约函数识别
            switch(functionSelector) {
                case "0x13b1e89a": // 假设这是storeDocument的选择器
                    parseStoreDocument(inputData);
                    break;
                case "0x1a6e6b28": // 假设这是verifyDocument(string)的选择器
                    parseVerifyDocument(inputData);
                    break;
                case "0x5d641b89": // 这是storeDocument(string,uint256)选择器
                    parseInputData(inputData);
                    break;
                default:
                    System.out.println("未知函数选择器: " + functionSelector);
            }

        } catch (Exception e) {
            System.out.println("解析失败: " + e.getMessage());
        }
    }

    private static void parseStoreDocument(String inputData) {
        System.out.println("调用函数: storeDocument");

        // 移除函数选择器（前10个字符）
        String paramsData = inputData.substring(10);

        // 解析字符串参数
        List<TypeReference<Type>> outputParameters = List.of();

        try {
            List<Type> decoded = FunctionReturnDecoder.decode(
                    "0x" + paramsData, outputParameters
            );

            if (!decoded.isEmpty()) {
                String documentHash = (String) decoded.get(0).getValue();
                System.out.println("文档哈希: " + documentHash);
            }
        } catch (Exception e) {
            System.out.println("参数解析失败，原始数据: " + paramsData);
        }
    }

    private static void parseVerifyDocument(String inputData) {
        System.out.println("调用函数: verifyDocument");
        // 类似的解析逻辑...
    }


    public static void parseInputData(String inputData) {
        System.out.println("=== Input Data 解析 ===");

        // 提取函数选择器
        String functionSelector = inputData.substring(0, 10);
        System.out.println("函数选择器: " + functionSelector);

        // 提取参数
        String params = inputData.substring(10);

        // 解析第一个参数（字符串位置）
        String stringOffset = params.substring(0, 64);
        System.out.println("字符串偏移量: " + stringOffset + " (" +
                Long.parseLong(stringOffset, 16) + " 字节)");

        // 解析第二个参数（uint256）
        String uint256Value = params.substring(64, 128);
        long numericValue = Long.parseLong(uint256Value, 16);
        System.out.println("Uint256 参数: " + uint256Value + " (十进制: " + numericValue + ")");

        // 解析字符串长度
        String stringLengthHex = params.substring(128, 192);
        int stringLength = Integer.parseInt(stringLengthHex, 16);
        System.out.println("字符串长度: " + stringLengthHex + " (" + stringLength + " 字符)");

        // 解析字符串内容
        String stringContentHex = params.substring(192);
        String stringContent = hexToString(stringContentHex);
        System.out.println("字符串内容 (十六进制): " + stringContentHex);
        System.out.println("字符串内容: " + stringContent);
    }

    private static String hexToString(String hex) {
        try {
            // 移除可能的填充零
            hex = hex.replaceAll("00+$", "");

            byte[] bytes = HexFormat.of().parseHex(hex);
            return new String(bytes, "UTF-8");
        } catch (Exception e) {
            return "无法解析为字符串";
        }
    }
}
