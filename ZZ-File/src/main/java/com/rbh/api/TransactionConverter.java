package com.rbh.api;

import org.web3j.protocol.core.methods.response.Transaction;
import java.math.BigInteger;

public class TransactionConverter {
    public static TransactionDTO fromWeb3jTransaction(Transaction tx) {
        if (tx == null) return null;
        TransactionDTO dto = new TransactionDTO();
        dto.setHash(ensure0xHex(tx.getHash()));
        dto.setNonce(ensure0xHex(tx.getNonce()));
        dto.setBlockHash(ensure0xHex(tx.getBlockHash()));
        dto.setBlockNumber(ensure0xHex(tx.getBlockNumber()));
        dto.setChainId(ensure0xHex(tx.getChainId()));
        dto.setTransactionIndex(ensure0xHex(tx.getTransactionIndex()));
        dto.setFrom(ensure0xHex(tx.getFrom()));
        dto.setTo(ensure0xHex(tx.getTo()));
        dto.setValue(ensure0xHex(tx.getValue()));
        dto.setGasPrice(ensure0xHex(tx.getGasPrice()));
        dto.setGas(ensure0xHex(tx.getGas()));
        dto.setInput(ensure0xHex(tx.getInput()));
        dto.setCreates(ensure0xHex(tx.getCreates()));
        dto.setPublicKey(ensure0xHex(tx.getPublicKey()));
        dto.setRaw(ensure0xHex(tx.getRaw()));
        dto.setR(ensure0xHex(tx.getR()));
        dto.setS(ensure0xHex(tx.getS()));
        // v 是 long 类型，特殊处理
        dto.setV(ensure0xHex(tx.getV()));
        dto.setYParity(ensure0xHex(tx.getyParity()));
        dto.setType(ensure0xHex(tx.getType()));
        dto.setMaxFeePerGas(ensure0xHex(tx.getMaxFeePerGas()));
        dto.setAccessList(tx.getAccessList()); // 直接赋值，假设 AccessListObject 可复用
        // maxFeePerBlobGas 可能抛出异常，需要单独处理
        try {
            dto.setMaxFeePerBlobGas(ensure0xHex(tx.getMaxFeePerBlobGas()));
        } catch (Exception e) {
            dto.setMaxFeePerBlobGas(null);
        }
        try {
            dto.setMaxPriorityFeePerGas(ensure0xHex(tx.getMaxPriorityFeePerGas()));
        } catch (Exception e) {
            dto.setMaxPriorityFeePerGas(null);
        }
        dto.setBlobVersionedHashes(tx.getBlobVersionedHashes());
        return dto;
    }

    private static String ensure0xHex(Object value) {
        if (value == null) return null;
        if (value instanceof String) {
            String s = (String) value;
            if (s.isEmpty()) return s;
            return s.startsWith("0x") ? s : "0x" + s;
        } else if (value instanceof BigInteger) {
            return "0x" + ((BigInteger) value).toString(16);
        } else if (value instanceof Long || value instanceof Integer) {
            return "0x" + Long.toString(((Number) value).longValue(), 16);
        }
        return value.toString();
    }
}
