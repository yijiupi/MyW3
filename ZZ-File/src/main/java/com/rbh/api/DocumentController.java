package com.rbh.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rbh.service.BlockchainService;
import com.rbh.util.FileHashUtil;
import com.rbh.util.function.ContractDeployer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.web3j.protocol.core.methods.response.Transaction;
import org.web3j.utils.Convert;

import java.math.BigInteger;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;

/**
 * 控制器：提供 REST API
 */
@RestController
@RequestMapping("/api")
public class DocumentController {

    @Autowired
    private BlockchainService blockchainService;

    @PostMapping("/upload")
    public ResponseEntity<?> upload(@RequestParam MultipartFile file, @RequestParam String url,
                                    @RequestParam String privateKey, @RequestParam String bytecode, @RequestParam String abi) {
        try {
            // 保存文件本地目录
            Path tempFile = Files.write(Paths.get("/tmp/" + file.getOriginalFilename()), file.getBytes());

            // 计算哈希
            String hash = FileHashUtil.sha256(tempFile);
            // 上链
            String txHash = blockchainService.storeDocumentHash(hash, url, privateKey, bytecode, abi);
            return ResponseEntity.ok(Map.of(
                    "fileName", file.getOriginalFilename(),
                    "fileHash", hash,
                    "txHash", txHash,
                    "message", "文件已成功上链存证"
            ));

        } catch (Exception e) {
            return ResponseEntity.status(500).body("错误: " + e.getMessage());
        }
    }

    @GetMapping("/transaction/{transactionHash}")
    public ResponseEntity<?> getTransactionDetails(@PathVariable String transactionHash, @RequestParam String url) {
        try {
            Transaction tx = blockchainService.getTransactionDetails(transactionHash, url);
            TransactionDTO dto = TransactionConverter.fromWeb3jTransaction(tx);
            return ResponseEntity.ok(dto);
        } catch (Exception e) {
            e.printStackTrace();  // 打印堆栈
            return ResponseEntity.status(500).body("getTransactionDetails验证失败: " + e.getMessage());
        }
    }

    @GetMapping("/balance/{address}")
    public ResponseEntity<?> checkBalance(@PathVariable String address, @RequestParam String url) {
        try {
            BigInteger wei = blockchainService.checkBalance(address, url);
            return ResponseEntity.ok(Map.of(
                    "address", address,
                    "wei", wei,
                    "balance", Convert.fromWei(wei.toString(), Convert.Unit.ETHER) + " ETH"));
        } catch (Exception e) {
            return ResponseEntity.status(500).body("checkBalance验证失败: " + e.getMessage());
        }
    }


    @PostMapping("/deploy")
    public ResponseEntity<?> deploy(@RequestBody Map<String, Object> payload) {
        try {
            // 从 payload 中提取字段
            String bin = (String) payload.get("bytecode");
            Object abiObj = payload.get("abi");
            List<?> args = (List<?>) payload.get("args");
            String from = (String) payload.get("from");
            String privateKey = (String) payload.get("privateKey");
            String url = (String) payload.get("url");

            String abi;
            if (abiObj instanceof List) {
                // 如果是 List，手动转换为 JSON 字符串
                abi = new ObjectMapper().writeValueAsString(abiObj);
            } else if (abiObj instanceof String) {
                abi = (String) abiObj;
            } else {
                return ResponseEntity.badRequest().body("ABI 格式错误");
            }

            ContractDeployer contractDeployer = new ContractDeployer(url, privateKey, bin, abi);
            Map<String, Object> deployContract = contractDeployer.deployContract(bin, abi);
            contractDeployer.saveContractAddress((String) deployContract.get("contractAddress"));
            return ResponseEntity.ok(deployContract);
        } catch (Exception e) {
            // 记录错误日志
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("部署失败: " + e.getMessage());
        }
    }

}

