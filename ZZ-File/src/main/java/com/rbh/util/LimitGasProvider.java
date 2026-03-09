package com.rbh.util;

import org.web3j.tx.gas.StaticGasProvider;

import java.math.BigInteger;

public class LimitGasProvider extends StaticGasProvider {
    public static final BigInteger GAS_LIMIT = BigInteger.valueOf(1000000L);
    public static final BigInteger GAS_PRICE = BigInteger.valueOf(1000000000L);// 1 Gwei = 10^9 Wei
    public LimitGasProvider() {
        super(GAS_PRICE, GAS_LIMIT);
    }
}