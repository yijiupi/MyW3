package com.rbh.util.function;

import org.web3j.abi.EventEncoder;
import org.web3j.abi.EventValues;
import org.web3j.abi.FunctionReturnDecoder;
import org.web3j.abi.datatypes.Event;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.generated.Bytes32;
import org.web3j.abi.datatypes.Utf8String;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.protocol.core.methods.response.Log;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.utils.Numeric;

import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class EventParser {

    /**
     * FileRecordCreated 事件定义
     * 对应: event FileRecordCreated(bytes32 indexed fileHash, string fileType, address sender, address receiver, uint256 timestamp)
     */
    private static final Event FILE_RECORD_CREATED_EVENT = new Event(
            "FileRecordCreated",
            Arrays.asList(
                    new org.web3j.abi.TypeReference<Bytes32>(true) {},  // indexed fileHash
                    new org.web3j.abi.TypeReference<Utf8String>() {},   // fileType
                    new org.web3j.abi.TypeReference<Address>() {},      // sender
                    new org.web3j.abi.TypeReference<Address>() {},      // receiver
                    new org.web3j.abi.TypeReference<Uint256>() {}       // timestamp
            )
    );

    /**
     * 事件响应类
     */
    public static class FileRecordCreatedEventResponse {
        private final byte[] fileHash;
        private final String fileType;
        private final String sender;
        private final String receiver;
        private final BigInteger timestamp;

        public FileRecordCreatedEventResponse(byte[] fileHash, String fileType, String sender, String receiver, BigInteger timestamp) {
            this.fileHash = fileHash;
            this.fileType = fileType;
            this.sender = sender;
            this.receiver = receiver;
            this.timestamp = timestamp;
        }

        // Getter 方法
        public String getFileHash() {
            return Numeric.toHexString(fileHash);
        }

        public String getFileType() {
            return fileType;
        }

        public String getSender() {
            return sender;
        }

        public String getReceiver() {
            return receiver;
        }

        public BigInteger getTimestamp() {
            return timestamp;
        }

        @Override
        public String toString() {
            return String.format(
                    "FileRecordCreatedEventResponse{\n" +
                            "  fileHash=%s\n" +
                            "  fileType=%s\n" +
                            "  sender=%s\n" +
                            "  receiver=%s\n" +
                            "  timestamp=%s\n" +
                            "}",
                    getFileHash(), fileType, sender, receiver, timestamp
            );
        }
    }

    /**
     * 从交易回执中获取 FileRecordCreated 事件
     */
    public static List<FileRecordCreatedEventResponse> checkLogsAndEvents(TransactionReceipt receipt) {
        List<FileRecordCreatedEventResponse> events = new ArrayList<>();
        if (receipt == null || receipt.getLogs() == null) {
            System.out.println("上链成功，但合约未执行");
            return events;
        }
        String eventSignature = EventEncoder.encode(FILE_RECORD_CREATED_EVENT);
        for (Log log : receipt.getLogs()) {
            // 检查日志是否匹配我们的事件
            if (isFileRecordCreatedEvent(log, eventSignature)) {
                FileRecordCreatedEventResponse event = parseFileRecordCreatedEvent(log);
                if (event != null) {
                    events.add(event);
                }
            }
        }
        return events;
    }

    /**
     * 检查日志是否匹配 FileRecordCreated 事件
     */
    private static boolean isFileRecordCreatedEvent(Log log, String eventSignature) {
        return log.getTopics() != null &&
                log.getTopics().size() > 0 &&
                log.getTopics().get(0).equals(eventSignature);
    }

    /**
     * 解析 FileRecordCreated 事件
     */
    private static FileRecordCreatedEventResponse parseFileRecordCreatedEvent(Log log) {
        try {
            EventValues eventValues = extractEventParameters(FILE_RECORD_CREATED_EVENT, log);

            if (eventValues == null) {
                return null;
            }

            // 获取索引参数 (indexed)
            byte[] fileHash = (byte[]) eventValues.getIndexedValues().get(0).getValue();

            // 获取非索引参数
            String fileType = (String) eventValues.getNonIndexedValues().get(0).getValue();
            String sender = (String) eventValues.getNonIndexedValues().get(1).getValue();
            String receiver = (String) eventValues.getNonIndexedValues().get(2).getValue();
            BigInteger timestamp = (BigInteger) eventValues.getNonIndexedValues().get(3).getValue();

            return new FileRecordCreatedEventResponse(fileHash, fileType, sender, receiver, timestamp);

        } catch (Exception e) {
            System.err.println("解析 FileRecordCreated 事件失败: " + e.getMessage());
            return null;
        }
    }

    /**
     * 从日志中提取事件参数
     */
    private static EventValues extractEventParameters(Event event, Log log) {
        List<Type> indexedValues = new ArrayList<>();
        List<Type> nonIndexedValues = new ArrayList<>();

        try {
            // 解析索引参数 (topics)
            List<org.web3j.abi.TypeReference<Type>> indexedParameters = event.getIndexedParameters();
            for (int i = 0; i < indexedParameters.size(); i++) {
                Type value = FunctionReturnDecoder.decodeIndexedValue(
                        log.getTopics().get(i + 1), // 第一个topic是事件签名
                        indexedParameters.get(i)
                );
                indexedValues.add(value);
            }

            // 解析非索引参数 (data)
            String data = log.getData();
            if (data != null && !data.equals("0x")) {
                nonIndexedValues = FunctionReturnDecoder.decode(
                        data,
                        event.getNonIndexedParameters()
                );
            }

            return new EventValues(indexedValues, nonIndexedValues);

        } catch (Exception e) {
            System.err.println("提取事件参数失败: " + e.getMessage());
            return null;
        }
    }
}
