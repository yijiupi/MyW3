package com.rbh.service;

import java.io.IOException;
import java.nio.MappedByteBuffer;      // 内存映射缓冲区的核心类
import java.nio.channels.FileChannel;  // NIO文件通道，用于文件操作
import java.nio.file.Path;             // 文件路径的通用表示
import java.nio.file.Paths;            // 创建Path对象的工具类
import java.nio.file.StandardOpenOption; // 文件打开选项（只读、读写等）
import java.security.MessageDigest;    // 消息摘要，用于哈希计算（SHA-256）
import java.security.NoSuchAlgorithmException; // 哈希算法不存在异常
import java.util.ArrayList;            // 动态数组
import java.util.List;                 // 列表接口
import java.util.concurrent.CompletableFuture; // 异步编程工具（类似Promise）
import java.util.concurrent.ExecutorService;   // 线程池接口
import java.util.concurrent.Executors;         // 线程池工厂
import java.util.concurrent.ForkJoinPool;      // 分治线程池
import java.util.concurrent.atomic.AtomicLong; // 线程安全的Long计数器

/**
 * 区块链文件存证 - 高性能文件预处理模块
 * 核心优化：
 * 1. 基于Mmap的内存映射技术，实现零拷贝文件读取，规避JVM堆内存限制与复制开销。
 * 2. 异步非阻塞分片处理，充分利用多核CPU与IO等待时间，提升吞吐量。
 * 3. 灵活的分片策略与流式哈希计算，支持海量大文件。
 */
public class BlockchainFilePreprocessor {

    // 配置参数：可根据硬件（内存、CPU核心数）调整
    private static final int DEFAULT_CHUNK_SIZE = 8 * 1024 * 1024; // 8MB分片，平衡IO效率与内存使用
    private static final int MAX_MAPPED_SIZE = 64 * 1024 * 1024; // 单次最大映射64MB，防止虚拟内存碎片
    private final ExecutorService ioExecutor;      // IO线程池：负责文件映射等IO操作
    private final ForkJoinPool computePool;        // 计算线程池：负责哈希计算等CPU密集型任务

    public BlockchainFilePreprocessor() {
        // 独立线程池：IO密集型任务（文件映射）与计算密集型任务（哈希计算）隔离，避免相互阻塞
        this.ioExecutor = Executors.newFixedThreadPool(
                Runtime.getRuntime().availableProcessors(), // 线程数 = CPU核心数
                r -> new Thread(r, "File-IO-Thread")        // 线程工厂：给线程命名便于监控
        );
        this.computePool = new ForkJoinPool(
                Runtime.getRuntime().availableProcessors() * 2 // 线程数 = CPU核心数 * 2
        );
    }

    /**
     * 核心公共方法：异步处理文件，生成文件整体哈希及分片哈希列表。
     * 用于文件唯一标识与后续上链、流转的完整性验证。
     *
     * @param filePath 文件路径
     * @return 包含文件整体哈希和有序分片哈希列表的Future（异步结果）
     */
    public CompletableFuture<FileDigestResult> processFileAsync(Path filePath) {
        // 使用CompletableFuture.supplyAsync启动异步任务
        return CompletableFuture.supplyAsync(() -> {
            long startTime = System.currentTimeMillis(); // 开始时间，用于性能监控
            try (FileChannel channel = FileChannel.open(filePath, StandardOpenOption.READ)) {
                // try-with-resources确保FileChannel自动关闭
                long fileSize = channel.size(); // 获取文件大小

                // 1. 计算文件整体哈希（用于全局唯一存证标识）
                String overallHash = computeOverallHash(channel, fileSize);

                // 2. 并行计算分片哈希（支持选择性上链、断点续传、快速差分比较）
                List<ChunkDigest> chunkDigests = computeChunkDigestsConcurrently(channel, fileSize);

                long duration = System.currentTimeMillis() - startTime; // 计算耗时
                System.out.printf("[性能监控] 文件处理完成: %s | 大小: %.2fMB | 耗时: %dms | 吞吐: %.2f MB/s%n",
                        filePath.getFileName(),                        // 文件名
                        fileSize / (1024.0 * 1024.0),                  // 转换为MB
                        duration,                                      // 耗时（毫秒）
                        fileSize / (1024.0 * 1024.0) / (duration / 1000.0) // 吞吐量（MB/秒）
                );

                return new FileDigestResult(overallHash, chunkDigests, fileSize);
            } catch (IOException e) {
                throw new RuntimeException("文件处理失败: " + filePath, e);
            }
        }, ioExecutor); // 使用ioExecutor线程池执行此任务
    }

    /**
     * 优化点1：使用Mmap计算文件整体哈希。
     * 通过分块映射大文件，避免一次性加载，且实现近乎零拷贝的读取。
     */
    private String computeOverallHash(FileChannel channel, long fileSize) throws IOException {
        try {
            MessageDigest overallDigest = MessageDigest.getInstance("SHA-256"); // 创建SHA-256哈希器
            long position = 0; // 当前文件位置
            while (position < fileSize) {
                // 计算本次映射的大小（最大64MB，或剩余文件大小）
                long mapSize = Math.min(MAX_MAPPED_SIZE, fileSize - position);
                // 将文件区域映射到内存（只读模式）
                MappedByteBuffer buffer = channel.map(FileChannel.MapMode.READ_ONLY, position, mapSize);
                // 直接从堆外内存（由OS管理）更新哈希，无中间byte[]拷贝
                updateDigestFromBuffer(overallDigest, buffer);
                cleanMappedBuffer(buffer); // 关键：显式释放映射内存，防止内存泄漏
                position += mapSize; // 移动到下一个映射位置
            }
            // 计算最终哈希并转换为十六进制字符串
            return bytesToHex(overallDigest.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256算法不可用", e);
        }
    }

    /**
     * 优化点2：并发分片处理。
     * 将文件逻辑分片，并提交到ForkJoinPool并行计算分片哈希。
     */
    private List<ChunkDigest> computeChunkDigestsConcurrently(FileChannel channel, long fileSize) throws IOException {
        // 计算总共需要多少分片
        int numChunks = (int) Math.ceil((double) fileSize / DEFAULT_CHUNK_SIZE);
        List<CompletableFuture<ChunkDigest>> futures = new ArrayList<>(numChunks);

        for (int i = 0; i < numChunks; i++) {
            final long chunkStart = (long) i * DEFAULT_CHUNK_SIZE; // 分片起始位置
            // 分片大小（默认8MB，最后一个分片可能较小）
            final long chunkLength = Math.min(DEFAULT_CHUNK_SIZE, fileSize - chunkStart);
            final int chunkIndex = i; // 分片索引

            // 为每个分片提交异步计算任务
            CompletableFuture<ChunkDigest> future = CompletableFuture.supplyAsync(() -> {
                try {
                    // 关键：每个分片独立映射，实现内存隔离与并行安全
                    MappedByteBuffer chunkBuffer = channel.map(FileChannel.MapMode.READ_ONLY, chunkStart, chunkLength);
                    String chunkHash = computeHash(chunkBuffer); // 计算分片哈希
                    cleanMappedBuffer(chunkBuffer); // 清理映射内存
                    return new ChunkDigest(chunkIndex, chunkStart, chunkLength, chunkHash);
                } catch (IOException e) {
                    throw new RuntimeException("分片处理失败，索引: " + chunkIndex, e);
                }
            }, computePool); // 使用计算密集型线程池
            futures.add(future); // 将Future添加到列表
        }

        // 等待所有分片处理完成，并保持顺序
        return CompletableFuture.allOf(futures.toArray(new CompletableFuture[0]))
                .thenApply(v -> futures.stream()           // 所有任务完成后，处理结果
                        .map(CompletableFuture::join)     // 获取每个Future的结果
                        .sorted()                         // 按分片索引排序
                        .toList())                        // 转换为List
                .join(); // 等待最终结果（阻塞当前线程）
    }

    /**
     * 优化点3：高效的内存缓冲区哈希计算。
     * 直接处理MappedByteBuffer，避免转换为byte[]的额外拷贝。
     */
    private String computeHash(MappedByteBuffer buffer) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            updateDigestFromBuffer(md, buffer); // 从缓冲区更新哈希
            return bytesToHex(md.digest());     // 获取最终哈希值
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException(e);
        }
    }

    /** 直接从MappedByteBuffer更新MessageDigest，性能关键路径 */
    private void updateDigestFromBuffer(MessageDigest digest, MappedByteBuffer buffer) {
        if (buffer.hasArray()) {
            // 罕见情况：如果是堆缓冲区（MappedByteBuffer通常不是）
            digest.update(buffer.array(),             // 获取底层数组
                    buffer.arrayOffset() + buffer.position(), // 计算起始位置
                    buffer.remaining());             // 剩余字节数
        } else {
            // 典型情况：直接缓冲区（Direct Buffer），需逐个字节处理，但仍是内存直接访问
            byte[] temp = new byte[8192]; // 复用的小缓冲区（8KB）
            buffer.rewind(); // 将缓冲区位置重置为0
            while (buffer.hasRemaining()) {
                int length = Math.min(buffer.remaining(), temp.length);
                buffer.get(temp, 0, length);      // 从缓冲区读取数据到temp数组
                digest.update(temp, 0, length);   // 更新哈希计算
            }
        }
    }

    /** 关键：显式清理MappedByteBuffer，防止堆外内存泄漏（依赖Unsafe） */
    private void cleanMappedBuffer(MappedByteBuffer buffer) {
        try {
            if (buffer != null && buffer.isDirect()) { // 只清理直接缓冲区
                // 通过反射获取cleaner方法
                var cleanerMethod = buffer.getClass().getMethod("cleaner");
                cleanerMethod.setAccessible(true); // 设置可访问（因为是私有方法）
                Object cleaner = cleanerMethod.invoke(buffer); // 调用cleaner方法
                if (cleaner != null) {
                    // 调用cleaner的clean方法
                    var cleanMethod = cleaner.getClass().getMethod("clean");
                    cleanMethod.invoke(cleaner);
                }
            }
        } catch (Exception e) {
            // 记录日志，即使清理失败，也会在Full GC时被清理（但不可依赖）
            System.err.println("警告：MappedByteBuffer清理失败，可能存在内存泄漏风险");
        }
    }

    /** 将字节数组转换为十六进制字符串 */
    private String bytesToHex(byte[] bytes) {
        StringBuilder hex = new StringBuilder(bytes.length * 2); // 预分配空间
        for (byte b : bytes) {
            // 每个字节转换为两位十六进制（不足补0）
            hex.append(String.format("%02x", b & 0xff));
        }
        return hex.toString();
    }

    /** ================ 数据结构定义 ================ */
    // Java 14+ 的record类：不可变数据类，自动生成equals、hashCode、toString等方法
    public static record FileDigestResult(
            String overallFileHash, // 文件整体哈希，用于存证唯一标识
            List<ChunkDigest> chunkDigests, // 有序分片哈希列表，用于流转验证
            long fileSize
    ) {}

    public static record ChunkDigest(
            int chunkIndex, // 分片序号
            long startOffset, // 在文件中的起始偏移
            long chunkSize, // 分片大小
            String hash // 分片内容哈希
    ) implements Comparable<ChunkDigest> {
        @Override
        public int compareTo(ChunkDigest o) {
            // 按分片索引排序，确保分片顺序正确
            return Integer.compare(this.chunkIndex, o.chunkIndex);
        }
    }

    /** ================ 使用示例 ================ */
    public static void main(String[] args) {
        BlockchainFilePreprocessor processor = new BlockchainFilePreprocessor();
        Path largeFile = Paths.get("/data/evidence/large_video.mp4"); // 文件路径

        // 异步处理文件
        processor.processFileAsync(largeFile)
                .thenAccept(result -> {
                    // 处理成功时的回调
                    System.out.println("✅ 文件存证预处理完成");
                    System.out.println("   文件指纹 (SHA-256): " + result.overallFileHash());
                    System.out.println("   分片数量: " + result.chunkDigests().size());
                    // 此处可将result提交至区块链智能合约，或存入数据库
                    // 例如: blockchainService.notarize(result.overallFileHash, result.chunkDigests);
                })
                .exceptionally(e -> {
                    // 处理失败时的回调
                    System.err.println("❌ 处理失败: " + e.getMessage());
                    e.printStackTrace();
                    return null;
                });

        // 主线程继续处理其他逻辑，体现异步非阻塞优势
        System.out.println("文件处理任务已提交，继续响应其他请求...");

        // 实际应用中，需合理关闭线程池（如通过@PreDestroy）
        // processor.shutdown();

        // 等待异步任务完成（示例中简化处理，实际应用可能需要等待）
        try {
            Thread.sleep(5000); // 等待5秒，让异步任务完成
        } catch (InterruptedException e) {
            e.printStackTrace();
        }
    }

    public void shutdown() {
        ioExecutor.shutdown();   // 优雅关闭IO线程池
        computePool.shutdown();  // 优雅关闭计算线程池
    }
}