package com.rbh.example;

import com.rbh.service.BlockchainFilePreprocessor;

import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.CompletableFuture;

public class ExampleUsage {
    public static void main(String[] args) {
        // 1. 创建处理器实例
        BlockchainFilePreprocessor processor = new BlockchainFilePreprocessor();

        // 2. 指定要处理的文件
        Path filePath = Paths.get("C:/Users/LHY/Downloads/DiscordSetup.exe");

        // 3. 异步处理文件
        CompletableFuture<BlockchainFilePreprocessor.FileDigestResult> future = processor.processFileAsync(filePath);

        // 4. 处理完成后获取结果
        future.thenAccept(result -> {
            System.out.println("文件哈希: " + result.overallFileHash());
            System.out.println("文件大小: " + result.fileSize() + " bytes");
            System.out.println("分片数量: " + result.chunkDigests().size());

            // 5. 可以将结果保存到数据库或发送到区块链
            saveToDatabase(result);
        });

        // 6. 程序结束时关闭线程池
        Runtime.getRuntime().addShutdownHook(new Thread(processor::shutdown));
    }

    private static void saveToDatabase(BlockchainFilePreprocessor.FileDigestResult result) {
        // 实现将结果保存到数据库的逻辑
        System.out.println("保存到数据库: " + result.overallFileHash());
    }
}
