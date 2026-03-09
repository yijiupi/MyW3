(function() {
    // 全局错误捕获，忽略来自扩展的错误
    window.addEventListener('error', function(e) {
        if (e.filename && e.filename.includes('chrome-extension://')) {
            e.stopImmediatePropagation();
            e.preventDefault();
            console.warn('忽略扩展错误:', e.error);
            return true;
        }
    });

    document.addEventListener('DOMContentLoaded', async function() {
        // --- 全局变量 ---
        let provider, signer, account = null;
        let network = null;
        let currentWalletName = '';
        let detectedWallets = [];

        // --- DOM 元素 ---
        const connectBtn = document.getElementById('connectWalletBtn');
        const disconnectBtn = document.getElementById('disconnectBtn');
        const accountDisplay = document.getElementById('accountDisplay');
        const networkDisplay = document.getElementById('networkDisplay');
        const connectedWalletNameSpan = document.getElementById('connectedWalletName');
        const copyAddressIcon = document.getElementById('copyAddressIcon');
        const walletSelectorModal = document.getElementById('walletSelectorModal');
        const walletListDiv = document.getElementById('walletList');
        const walletCountSpan = document.getElementById('walletCount');
        const refreshWalletsBtn = document.getElementById('refreshWalletsBtn');
        const closeModalBtn = document.getElementById('closeModalBtn');

        // 合约地址输入及常用地址管理
        const contractAddressInput = document.getElementById('contractAddressInput');
        const savedContractsSelect = document.getElementById('savedContractsSelect');
        const saveContractBtn = document.getElementById('saveContractBtn');
        const deleteContractBtn = document.getElementById('deleteContractBtn');

        // 上传存证
        const fileInput = document.getElementById('fileInput');
        const uploadBtn = document.getElementById('uploadBtn');
        const uploadResult = document.getElementById('uploadResult');

        // 查询文件信息
        const fileHashInput = document.getElementById('fileHashInput');
        const queryBtn = document.getElementById('queryBtn');
        const queryResult = document.getElementById('queryResult');

        // 转移所有权
        const transferFileHashInput = document.getElementById('transferFileHashInput');
        const newOwnerInput = document.getElementById('newOwnerInput');
        const transferBtn = document.getElementById('transferBtn');
        const transferResult = document.getElementById('transferResult');

        // 查询用户文件
        const userAddressInput = document.getElementById('userAddressInput');
        const getUserFilesBtn = document.getElementById('getUserFilesBtn');
        const refreshUserFilesBtn = document.getElementById('refreshUserFilesBtn');
        const userFilesResult = document.getElementById('userFilesResult');

        // --- 合约 ABI（完整版）---
        const CONTRACT_ABI = [
            "function uploadFile(bytes32 _fileHash, string memory _fileName) public",
            "function getFileInfo(bytes32 _fileHash) public view returns (tuple(bytes32 fileHash, string fileName, address uploader, uint256 timestamp, address owner))",
            "function transferOwnership(bytes32 _fileHash, address _newOwner) public",
            "function getUserFiles(address _user) public view returns (bytes32[] memory)",
            "function getContractAddress() public view returns (address)",
            "event FileUploaded(bytes32 indexed fileHash, address indexed uploader, address contractAddress, uint256 timestamp, string fileName)",
            "event OwnershipTransferred(bytes32 indexed fileHash, address indexed previousOwner, address indexed newOwner)"
        ];

        // --- 辅助函数：安全设置结果 ---
        function setResult(container, data, isError = false) {
            while (container.firstChild) container.removeChild(container.firstChild);
            if (isError) {
                const errorSpan = document.createElement('span');
                errorSpan.style.color = '#b91c1c';
                errorSpan.textContent = `❌ ${data}`;
                container.appendChild(errorSpan);
            } else {
                if (typeof data === 'object') {
                    const pre = document.createElement('pre');
                    pre.style.margin = '0';
                    pre.style.fontFamily = 'monospace';
                    pre.style.whiteSpace = 'pre-wrap';
                    pre.style.wordBreak = 'break-word';
                    pre.textContent = JSON.stringify(data, null, 2);
                    container.appendChild(pre);
                } else {
                    container.textContent = data;
                }
            }
        }

        // --- 文件读取辅助函数 ---
        function readFileAsArrayBuffer(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsArrayBuffer(file);
            });
        }

        // --- 复制地址功能 ---
        if (copyAddressIcon) {
            copyAddressIcon.addEventListener('click', function() {
                const address = accountDisplay.childNodes[0]?.nodeValue?.trim() || account;
                if (address && address !== '未连接') {
                    navigator.clipboard.writeText(address).then(() => {
                        const originalText = copyAddressIcon.textContent;
                        copyAddressIcon.textContent = '✅';
                        copyAddressIcon.style.opacity = '1';
                        setTimeout(() => {
                            copyAddressIcon.textContent = originalText;
                        }, 1000);
                    }).catch(err => {
                        console.error('复制失败:', err);
                        alert('复制失败，请手动复制');
                    });
                }
            });
        }

        // --- 常用合约地址管理函数 ---
        function loadSavedContracts() {
            const saved = localStorage.getItem('savedContracts');
            return saved ? JSON.parse(saved) : [];
        }
        function saveContracts(contracts) {
            localStorage.setItem('savedContracts', JSON.stringify(contracts));
        }
        function updateContractSelect() {
            const contracts = loadSavedContracts();
            savedContractsSelect.innerHTML = '<option value="">-- 选择保存的合约地址 --</option>';
            contracts.forEach(addr => {
                const option = document.createElement('option');
                option.value = addr;
                option.textContent = addr;
                savedContractsSelect.appendChild(option);
            });
        }
        updateContractSelect();

        // 保存当前合约地址
        if (saveContractBtn) {
            saveContractBtn.addEventListener('click', () => {
                const addr = contractAddressInput.value.trim();
                if (!ethers.utils.isAddress(addr)) {
                    alert('请输入有效的合约地址');
                    return;
                }
                const contracts = loadSavedContracts();
                if (!contracts.includes(addr)) {
                    contracts.push(addr);
                    saveContracts(contracts);
                    updateContractSelect();
                } else {
                    alert('地址已存在');
                }
            });
        }

        // 删除选中的地址
        if (deleteContractBtn) {
            deleteContractBtn.addEventListener('click', () => {
                const selected = savedContractsSelect.value;
                if (!selected) return;
                let contracts = loadSavedContracts();
                contracts = contracts.filter(a => a !== selected);
                saveContracts(contracts);
                updateContractSelect();
            });
        }

        // 选择下拉菜单时填充到输入框
        if (savedContractsSelect) {
            savedContractsSelect.addEventListener('change', () => {
                const selected = savedContractsSelect.value;
                if (selected) {
                    contractAddressInput.value = selected;
                }
            });
        }

        // --- 钱包检测（同之前）---
        function detectWallets() {
            return new Promise((resolve) => {
                const wallets = [];
                const seenProviders = new Set();

                function addProvider(provider, info = null) {
                    if (!provider || seenProviders.has(provider)) return;
                    seenProviders.add(provider);
                    let name = '未知钱包';
                    let rdns = 'unknown';
                    if (info) {
                        name = info.name || name;
                        rdns = info.rdns || rdns;
                    } else {
                        try {
                            if (provider.isMetaMask) name = 'MetaMask';
                            else if (provider.isCoinbaseWallet) name = 'Coinbase Wallet';
                            else if (provider.isZerion) name = 'Zerion';
                            else if (provider.isOptimism || provider.isOPWallet) name = 'OP_WALLET';
                        } catch (e) {
                            console.warn('检测钱包属性时出错', e);
                        }
                    }
                    wallets.push({ name, provider, rdns });
                }

                const handleAnnounce = (event) => {
                    try {
                        const { info, provider } = event.detail || {};
                        addProvider(provider, info);
                    } catch (e) {
                        console.warn('处理钱包广播时出错', e);
                    }
                };
                window.addEventListener('eip6963:announceProvider', handleAnnounce);
                window.dispatchEvent(new Event('eip6963:requestProvider'));

                setTimeout(() => {
                    try {
                        if (window.ethereum) addProvider(window.ethereum);
                        if (window.ethereum?.providers) {
                            window.ethereum.providers.forEach(p => addProvider(p));
                        }
                        const globals = [
                            { obj: window.coinbaseWalletExtension, name: 'Coinbase Wallet' },
                            { obj: window.zerion, name: 'Zerion' },
                            { obj: window.optimismWallet, name: 'OP_WALLET' }
                        ];
                        globals.forEach(g => { if (g.obj) addProvider(g.obj, { name: g.name, rdns: 'unknown' }); });
                    } catch (e) {
                        console.warn('扫描传统注入时出错', e);
                    }

                    window.removeEventListener('eip6963:announceProvider', handleAnnounce);

                    const map = new Map();
                    wallets.forEach(w => {
                        let key = w.name === 'MetaMask' ? 'metamask' : (w.rdns !== 'unknown' ? w.rdns : w.name);
                        if (!map.has(key) || (map.get(key).rdns === 'unknown' && w.rdns !== 'unknown')) {
                            map.set(key, w);
                        }
                    });
                    resolve(Array.from(map.values()));
                }, 2000);
            });
        }

        // --- 显示钱包选择器 ---
        async function showWalletSelector() {
            if (detectedWallets.length === 0) {
                detectedWallets = await detectWallets();
            }
            walletSelectorModal.style.display = 'flex';
            await refreshWalletList();
        }

        async function refreshWalletList() {
            while (walletListDiv.firstChild) walletListDiv.removeChild(walletListDiv.firstChild);
            const loading = document.createElement('div');
            loading.style.textAlign = 'center';
            loading.style.padding = '2rem';
            loading.textContent = '⏳ 正在检测钱包...';
            walletListDiv.appendChild(loading);
            if (walletCountSpan) walletCountSpan.textContent = '检测中...';

            if (detectedWallets.length === 0) {
                detectedWallets = await detectWallets();
            }

            while (walletListDiv.firstChild) walletListDiv.removeChild(walletListDiv.firstChild);

            if (detectedWallets.length === 0) {
                const empty = document.createElement('div');
                empty.style.textAlign = 'center';
                empty.style.padding = '2rem';
                empty.style.color = '#666';
                empty.textContent = '未检测到任何以太坊钱包';
                walletListDiv.appendChild(empty);
                if (walletCountSpan) walletCountSpan.textContent = '0 个钱包';
                return;
            }

            if (walletCountSpan) walletCountSpan.textContent = `${detectedWallets.length} 个钱包`;

            detectedWallets.forEach(wallet => {
                const option = document.createElement('div');
                option.className = 'wallet-option';
                option.onclick = () => selectWallet(wallet.rdns !== 'unknown' ? wallet.rdns : wallet.name);

                const icon = document.createElement('div');
                icon.className = 'wallet-icon';
                icon.textContent = wallet.name.charAt(0);
                option.appendChild(icon);

                const info = document.createElement('div');
                info.className = 'wallet-info';

                const nameDiv = document.createElement('div');
                nameDiv.className = 'wallet-name';
                nameDiv.textContent = wallet.name;
                info.appendChild(nameDiv);

                const installed = document.createElement('div');
                installed.className = 'wallet-installed';
                installed.textContent = '✓ 已安装';
                info.appendChild(installed);

                option.appendChild(info);
                walletListDiv.appendChild(option);
            });
        }

        // 选择钱包
        window.selectWallet = selectWallet;
        async function selectWallet(identifier) {
            walletSelectorModal.style.display = 'none';
            const selected = detectedWallets.find(w => w.rdns === identifier || w.name === identifier);
            if (!selected) return;

            try {
                const selectedProvider = selected.provider;
                currentWalletName = selected.name;
                provider = new ethers.providers.Web3Provider(selectedProvider);
                await provider.send("eth_requestAccounts", []);
                signer = provider.getSigner();
                account = await signer.getAddress();
                network = await provider.getNetwork();

                // 更新显示：地址 + 复制图标
                accountDisplay.innerHTML = `${account.slice(0, 6)}...${account.slice(-4)} <span id="copyAddressIcon" class="copy-icon" title="复制地址">📋</span>`;
                const newCopyIcon = document.getElementById('copyAddressIcon');
                if (newCopyIcon) {
                    newCopyIcon.addEventListener('click', function() {
                        navigator.clipboard.writeText(account).then(() => {
                            const originalText = this.textContent;
                            this.textContent = '✅';
                            this.style.opacity = '1';
                            setTimeout(() => {
                                this.textContent = originalText;
                            }, 1000);
                        }).catch(err => {
                            console.error('复制失败:', err);
                            alert('复制失败，请手动复制');
                        });
                    });
                }

                networkDisplay.textContent = network.name ? `🌐 ${network.name}` : `链ID: ${network.chainId}`;
                connectedWalletNameSpan.textContent = `已连接: ${currentWalletName}`;
                connectedWalletNameSpan.style.display = 'inline-block';

                // 启用所有功能按钮
                uploadBtn.disabled = false;
                queryBtn.disabled = false;
                transferBtn.disabled = false;
                getUserFilesBtn.disabled = false;
                refreshUserFilesBtn.disabled = false;

                localStorage.setItem('lastWalletId', selected.rdns !== 'unknown' ? selected.rdns : selected.name);
            } catch (error) {
                console.error(error);
                alert('连接失败: ' + (error.message || '用户拒绝连接'));
            }
        }

        function disconnectWallet() {
            account = null;
            provider = null;
            signer = null;
            currentWalletName = '';
            accountDisplay.innerHTML = '未连接 <span id="copyAddressIcon" class="copy-icon" style="display: none;">📋</span>';
            networkDisplay.textContent = '⛓️ --';
            connectedWalletNameSpan.style.display = 'none';

            uploadBtn.disabled = true;
            queryBtn.disabled = true;
            transferBtn.disabled = true;
            getUserFilesBtn.disabled = true;
            refreshUserFilesBtn.disabled = true;

            localStorage.removeItem('lastWalletId');
        }

        // --- 自动重连 ---
        async function autoConnect() {
            if (!window.ethereum) return;
            const lastWalletId = localStorage.getItem('lastWalletId');
            if (lastWalletId && detectedWallets.length > 0) {
                const lastWallet = detectedWallets.find(w => (w.rdns === lastWalletId) || (w.name === lastWalletId));
                if (lastWallet) {
                    try {
                        await selectWallet(lastWallet.rdns !== 'unknown' ? lastWallet.rdns : lastWallet.name);
                        return;
                    } catch (error) {
                        console.warn('恢复上次钱包失败', error);
                    }
                }
            }
        }

        function safeAddEventListener(element, event, handler) {
            if (element) element.addEventListener(event, handler);
            else console.debug(`元素未找到，跳过事件绑定: ${event}`);
        }

        safeAddEventListener(connectBtn, 'click', showWalletSelector);
        safeAddEventListener(disconnectBtn, 'click', disconnectWallet);
        safeAddEventListener(refreshWalletsBtn, 'click', refreshWalletList);
        safeAddEventListener(closeModalBtn, 'click', () => walletSelectorModal.style.display = 'none');

        // --- 上传文件存证 ---
        safeAddEventListener(uploadBtn, 'click', async () => {
            if (!account) {
                setResult(uploadResult, '请先连接钱包', true);
                return;
            }
            const file = fileInput.files[0];
            if (!file) {
                setResult(uploadResult, '请选择文件', true);
                return;
            }
            const contractAddress = contractAddressInput.value.trim();
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(uploadResult, '合约地址无效', true);
                return;
            }

            uploadBtn.disabled = true;
            setResult(uploadResult, '正在计算文件哈希...');

            try {
                const fileBuffer = await readFileAsArrayBuffer(file);
                const fileHash = ethers.utils.keccak256(new Uint8Array(fileBuffer));
                const fileName = file.name;

                const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, signer);

                setResult(uploadResult, '等待钱包确认...');

                const tx = await contract.uploadFile(fileHash, fileName);
                setResult(uploadResult, '交易已发送，等待确认...');

                const receipt = await tx.wait();

                const event = receipt.events?.find(e => e.event === 'FileUploaded');
                if (event) {
                    const result = {
                        transactionHash: receipt.transactionHash,
                        fileHash: event.args.fileHash,
                        fileName: event.args.fileName,
                        uploader: event.args.uploader,
                        timestamp: new Date(event.args.timestamp.toNumber() * 1000).toLocaleString(),
                        contractAddress: event.args.contractAddress
                    };
                    setResult(uploadResult, result);
                } else {
                    setResult(uploadResult, { transactionHash: receipt.transactionHash, message: '上传成功，但未找到事件' });
                }
            } catch (err) {
                console.error(err);
                let msg = err.message;
                if (msg.includes('execution reverted')) {
                    msg = '合约执行回滚：' + msg;
                }
                setResult(uploadResult, `上传失败: ${msg}`, true);
            } finally {
                uploadBtn.disabled = false;
            }
        });

        // --- 查询文件信息 ---
        safeAddEventListener(queryBtn, 'click', async () => {
            if (!account) {
                setResult(queryResult, '请先连接钱包', true);
                return;
            }
            const fileHash = fileHashInput.value.trim();
            if (!fileHash) {
                setResult(queryResult, '请输入文件哈希', true);
                return;
            }
            if (!fileHash.startsWith('0x') || fileHash.length !== 66) {
                setResult(queryResult, '文件哈希必须是 0x 开头的 32 字节哈希（长度66）', true);
                return;
            }
            const contractAddress = contractAddressInput.value.trim();
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(queryResult, '合约地址无效', true);
                return;
            }

            queryBtn.disabled = true;
            setResult(queryResult, '查询中...');

            try {
                const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
                const info = await contract.getFileInfo(fileHash);

                const result = {
                    fileHash: info.fileHash,
                    fileName: info.fileName,
                    uploader: info.uploader,
                    timestamp: new Date(info.timestamp.toNumber() * 1000).toLocaleString(),
                    owner: info.owner
                };
                setResult(queryResult, result);
            } catch (err) {
                console.error(err);
                let msg = err.message;
                if (msg.includes('execution reverted')) {
                    msg = '文件不存在或无法查询';
                }
                setResult(queryResult, `查询失败: ${msg}`, true);
            } finally {
                queryBtn.disabled = false;
            }
        });

        // --- 转移所有权 ---
        safeAddEventListener(transferBtn, 'click', async () => {
            if (!account) {
                setResult(transferResult, '请先连接钱包', true);
                return;
            }
            const fileHash = transferFileHashInput.value.trim();
            if (!fileHash) {
                setResult(transferResult, '请输入文件哈希', true);
                return;
            }
            if (!fileHash.startsWith('0x') || fileHash.length !== 66) {
                setResult(transferResult, '文件哈希必须是 0x 开头的 32 字节哈希（长度66）', true);
                return;
            }
            const newOwner = newOwnerInput.value.trim();
            if (!ethers.utils.isAddress(newOwner)) {
                setResult(transferResult, '新所有者地址无效', true);
                return;
            }
            const contractAddress = contractAddressInput.value.trim();
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(transferResult, '合约地址无效', true);
                return;
            }

            transferBtn.disabled = true;
            setResult(transferResult, '等待钱包确认...');

            try {
                const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, signer);
                const tx = await contract.transferOwnership(fileHash, newOwner);
                setResult(transferResult, '交易已发送，等待确认...');
                const receipt = await tx.wait();

                const event = receipt.events?.find(e => e.event === 'OwnershipTransferred');
                if (event) {
                    const result = {
                        transactionHash: receipt.transactionHash,
                        fileHash: event.args.fileHash,
                        previousOwner: event.args.previousOwner,
                        newOwner: event.args.newOwner
                    };
                    setResult(transferResult, result);
                } else {
                    setResult(transferResult, { transactionHash: receipt.transactionHash, message: '转移成功，但未找到事件' });
                }
            } catch (err) {
                console.error(err);
                let msg = err.message;
                if (msg.includes('execution reverted')) {
                    msg = '转移失败：可能不是所有者或文件不存在';
                }
                setResult(transferResult, `转移失败: ${msg}`, true);
            } finally {
                transferBtn.disabled = false;
            }
        });

        // --- 查询用户文件（核心）---
        async function fetchUserFiles(userAddress) {
            const contractAddress = contractAddressInput.value.trim();
            if (!ethers.utils.isAddress(contractAddress)) {
                throw new Error('合约地址无效');
            }
            const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
            return await contract.getUserFiles(userAddress);
        }

        safeAddEventListener(getUserFilesBtn, 'click', async () => {
            if (!account) { setResult(userFilesResult, '请先连接钱包', true); return; }
            let userAddress = userAddressInput.value.trim() || account;
            if (!ethers.utils.isAddress(userAddress)) { setResult(userFilesResult, '用户地址无效', true); return; }

            getUserFilesBtn.disabled = true;
            if (refreshUserFilesBtn) refreshUserFilesBtn.disabled = true;
            setResult(userFilesResult, '查询中...');

            try {
                const fileHashes = await fetchUserFiles(userAddress);
                if (fileHashes.length === 0) {
                    setResult(userFilesResult, { message: '该用户没有上传过文件', count: 0 });
                } else {
                    // 构建带按钮的列表
                    const container = userFilesResult;
                    while (container.firstChild) container.removeChild(container.firstChild);
                    const listDiv = document.createElement('div');
                    listDiv.style.display = 'flex';
                    listDiv.style.flexDirection = 'column';
                    listDiv.style.gap = '0.5rem';
                    fileHashes.forEach(hash => {
                        const row = document.createElement('div');
                        row.style.display = 'flex';
                        row.style.gap = '0.5rem';
                        row.style.alignItems = 'center';
                        const span = document.createElement('span');
                        span.style.fontFamily = 'monospace';
                        span.style.fontSize = '0.8rem';
                        span.style.wordBreak = 'break-all';
                        span.style.flex = '1';
                        span.textContent = hash;
                        const btn = document.createElement('button');
                        btn.className = 'button-outline';
                        btn.style.padding = '0.2rem 0.5rem';
                        btn.style.fontSize = '0.8rem';
                        btn.textContent = '查询';
                        btn.onclick = () => {
                            fileHashInput.value = hash;
                            queryBtn.click(); // 自动触发查询
                        };
                        row.appendChild(span);
                        row.appendChild(btn);
                        listDiv.appendChild(row);
                    });
                    container.appendChild(listDiv);
                }
            } catch (err) {
                console.error(err);
                setResult(userFilesResult, `查询失败: ${err.message}`, true);
            } finally {
                getUserFilesBtn.disabled = false;
                if (refreshUserFilesBtn) refreshUserFilesBtn.disabled = false;
            }
        });

        // 刷新按钮：重新获取当前用户文件列表
        safeAddEventListener(refreshUserFilesBtn, 'click', () => {
            if (account) {
                // 刷新时不清空输入，但可以使用当前账户
                if (!userAddressInput.value.trim()) {
                    userAddressInput.value = account;
                }
                getUserFilesBtn.click();
            }
        });

        // 初始化：检测钱包并尝试自动重连
        detectedWallets = await detectWallets();
        autoConnect();
    });
})();