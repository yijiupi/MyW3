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
        // ========== 全局变量 ==========
        let provider, signer, account = null;
        let network = null;
        let currentWalletName = '';
        let detectedWallets = [];

        // ========== 公共 DOM 元素 ==========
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

        // ========== 主面板元素 ==========
        const apiBaseInput = document.getElementById('apiBaseInput');
        const rpcUrlInput = document.getElementById('rpcUrlInput');
        const privateKeyInput = document.getElementById('privateKeyInput');
        const mockCheckbox = document.getElementById('mockCheckbox');
        const diagnosticTrigger = document.getElementById('diagnosticTrigger');
        const diagnosticPanel = document.getElementById('diagnosticPanel');
        const diagnosticResult = document.getElementById('diagnosticResult');
        const pingTestBtn = document.getElementById('pingTestBtn');
        const corsTestBtn = document.getElementById('corsTestBtn');
        const closeDiagnosticBtn = document.getElementById('closeDiagnosticBtn');
        const bytecodeInput = document.getElementById('bytecodeInput');
        const abiInput = document.getElementById('abiInput');
        const argsInput = document.getElementById('argsInput');
        const loadBytecodeFileBtn = document.getElementById('loadBytecodeFileBtn');
        const loadAbiFileBtn = document.getElementById('loadAbiFileBtn');
        const fileInput = document.getElementById('fileInput');
        const uploadBtn = document.getElementById('uploadBtn');
        const uploadResult = document.getElementById('uploadResult');
        const balanceAddressInput = document.getElementById('balanceAddressInput');
        const queryBalanceBtn = document.getElementById('queryBalanceBtn');
        const balanceResult = document.getElementById('balanceResult');
        const deployBtn = document.getElementById('deployBtn');
        const deployResult = document.getElementById('deployResult');
        const txHashInput = document.getElementById('txHashInput');
        const queryTxDetailBtn = document.getElementById('queryTxDetailBtn');
        const transactionsContainer = document.getElementById('transactionsContainer');

        // ========== 合约面板元素 ==========
        const contractAddressInput = document.getElementById('contractAddressInput');
        const savedContractsSelect = document.getElementById('savedContractsSelect');
        const saveContractBtn = document.getElementById('saveContractBtn');
        const deleteContractBtn = document.getElementById('deleteContractBtn');
        const contractFileInput = document.getElementById('contractFileInput');
        const contractUploadBtn = document.getElementById('contractUploadBtn');
        const contractUploadResult = document.getElementById('contractUploadResult');
        const contractFileHashInput = document.getElementById('contractFileHashInput');
        const contractQueryBtn = document.getElementById('contractQueryBtn');
        const contractQueryResult = document.getElementById('contractQueryResult');
        const transferFileHashInput = document.getElementById('transferFileHashInput');
        const newOwnerInput = document.getElementById('newOwnerInput');
        const transferBtn = document.getElementById('transferBtn');
        const transferResult = document.getElementById('transferResult');
        const userAddressInput = document.getElementById('userAddressInput');
        const getUserFilesBtn = document.getElementById('getUserFilesBtn');
        const getOwnedFilesBtn = document.getElementById('getOwnedFilesBtn'); // 新增按所有者查询
        const refreshUserFilesBtn = document.getElementById('refreshUserFilesBtn');
        const userFilesResult = document.getElementById('userFilesResult');

        // ========== Etherscan 元素 ==========
        const etherscanNetworkSelect = document.getElementById('etherscanNetworkSelect');
        const etherscanApiKey = document.getElementById('etherscanApiKey');
        const fetchContractTxsBtn = document.getElementById('fetchContractTxsBtn');
        const contractTxsResult = document.getElementById('contractTxsResult');
        const prevPageBtn = document.getElementById('prevPageBtn');
        const nextPageBtn = document.getElementById('nextPageBtn');
        const pageInfo = document.getElementById('pageInfo');

        // 当前分页状态
        let currentPage = 1;
        let totalPages = 1;

        // ========== 检查关键元素是否存在 ==========
        if (!connectBtn) {
            console.error('错误: 未找到 connectWalletBtn 元素');
            return;
        }
        if (!walletSelectorModal) {
            console.error('错误: 未找到 walletSelectorModal 元素');
            return;
        }

        // ========== 合约 ABI ==========
        const CONTRACT_ABI = [
            "function uploadFile(bytes32 _fileHash, string memory _fileName) public",
            "function getFileInfo(bytes32 _fileHash) public view returns (tuple(bytes32 fileHash, string fileName, address uploader, uint256 timestamp, address owner))",
            "function transferOwnership(bytes32 _fileHash, address _newOwner) public",
            "function getUserFiles(address _user) public view returns (bytes32[] memory)",
            "function getContractAddress() public view returns (address)",
            "event FileUploaded(bytes32 indexed fileHash, address indexed uploader, address contractAddress, uint256 timestamp, string fileName)",
            "event OwnershipTransferred(bytes32 indexed fileHash, address indexed previousOwner, address indexed newOwner)"
        ];

        // ========== 辅助函数 ==========
        function setResult(container, data, isError = false) {
            if (!container) return;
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

        function readFileAsArrayBuffer(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsArrayBuffer(file);
            });
        }

        function readFileAsText(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = (e) => reject(e);
                reader.readAsText(file);
            });
        }

        function getApiBase() {
            return apiBaseInput ? apiBaseInput.value.trim().replace(/\/$/, '') : '';
        }

        function getRpcUrl() {
            return rpcUrlInput ? rpcUrlInput.value.trim() : '';
        }

        function getPrivateKey() {
            return privateKeyInput ? privateKeyInput.value.trim() : '';
        }

        function isMockMode() {
            return mockCheckbox ? mockCheckbox.checked : false;
        }

        // ========== 复制地址功能 ==========
        if (copyAddressIcon) {
            copyAddressIcon.addEventListener('click', function() {
                const address = accountDisplay && accountDisplay.childNodes[0]?.nodeValue?.trim() || account;
                if (address && address !== '未连接') {
                    navigator.clipboard.writeText(address).then(() => {
                        const originalText = copyAddressIcon.textContent;
                        copyAddressIcon.textContent = '✅';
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

        // ========== 钱包检测 ==========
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
                    console.log('检测到的钱包:', Array.from(map.values()));
                    resolve(Array.from(map.values()));
                }, 2000);
            });
        }

        // ========== 钱包选择器 ==========
        async function showWalletSelector() {
            console.log('显示钱包选择器');
            if (detectedWallets.length === 0) {
                detectedWallets = await detectWallets();
            }
            if (!walletSelectorModal) {
                console.error('模态框元素不存在');
                return;
            }
            walletSelectorModal.style.display = 'flex';
            await refreshWalletList();
        }

        async function refreshWalletList() {
            if (!walletListDiv) return;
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
            if (!walletSelectorModal) return;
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

                // 更新显示
                if (accountDisplay) {
                    accountDisplay.innerHTML = `${account.slice(0, 6)}...${account.slice(-4)} <span id="copyAddressIcon" class="copy-icon" title="复制地址">📋</span>`;
                }
                const newCopyIcon = document.getElementById('copyAddressIcon');
                if (newCopyIcon) {
                    newCopyIcon.addEventListener('click', function() {
                        navigator.clipboard.writeText(account).then(() => {
                            const originalText = this.textContent;
                            this.textContent = '✅';
                            setTimeout(() => {
                                this.textContent = originalText;
                            }, 1000);
                        }).catch(err => {
                            console.error('复制失败:', err);
                            alert('复制失败，请手动复制');
                        });
                    });
                }

                if (networkDisplay) {
                    networkDisplay.textContent = network.name ? `🌐 ${network.name}` : `链ID: ${network.chainId}`;
                }
                if (connectedWalletNameSpan) {
                    connectedWalletNameSpan.textContent = `已连接: ${currentWalletName}`;
                    connectedWalletNameSpan.style.display = 'inline-block';
                }

                // 启用所有功能按钮
                const allButtons = [
                    uploadBtn, queryBalanceBtn, deployBtn, queryTxDetailBtn,
                    contractUploadBtn, contractQueryBtn, transferBtn,
                    getUserFilesBtn, getOwnedFilesBtn, refreshUserFilesBtn
                ];
                allButtons.forEach(btn => { if (btn) btn.disabled = false; });

                // 保存钱包标识到 localStorage
                const walletId = selected.rdns !== 'unknown' ? selected.rdns : selected.name;
                localStorage.setItem('lastWalletId', walletId);
                console.log('已保存钱包ID:', walletId);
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
            if (accountDisplay) {
                accountDisplay.innerHTML = '未连接 <span id="copyAddressIcon" class="copy-icon" style="display: none;">📋</span>';
            }
            if (networkDisplay) {
                networkDisplay.textContent = '⛓️ --';
            }
            if (connectedWalletNameSpan) {
                connectedWalletNameSpan.style.display = 'none';
            }

            const allButtons = [
                uploadBtn, queryBalanceBtn, deployBtn, queryTxDetailBtn,
                contractUploadBtn, contractQueryBtn, transferBtn,
                getUserFilesBtn, getOwnedFilesBtn, refreshUserFilesBtn
            ];
            allButtons.forEach(btn => { if (btn) btn.disabled = true; });

            localStorage.removeItem('lastWalletId');
            console.log('钱包已断开，清除保存的ID');
        }

        // ========== 自动重连 ==========
        async function autoConnect(retries = 3) {
            console.log('尝试自动重连...');
            const lastWalletId = localStorage.getItem('lastWalletId');
            if (!lastWalletId) {
                console.log('没有上次连接记录');
                return;
            }

            for (let i = 0; i < retries; i++) {
                if (window.ethereum) break;
                console.log(`等待钱包注入 (${i+1}/${retries})...`);
                await new Promise(resolve => setTimeout(resolve, 500));
            }

            if (!window.ethereum) {
                console.warn('钱包未注入，无法自动重连');
                return;
            }

            if (detectedWallets.length === 0) {
                detectedWallets = await detectWallets();
            }

            const lastWallet = detectedWallets.find(w => (w.rdns === lastWalletId) || (w.name === lastWalletId));
            if (!lastWallet) {
                console.log('上次连接的钱包未找到，清除记录');
                localStorage.removeItem('lastWalletId');
                return;
            }

            try {
                console.log('尝试恢复连接钱包:', lastWallet.name);
                await selectWallet(lastWallet.rdns !== 'unknown' ? lastWallet.rdns : lastWallet.name);
                console.log('自动重连成功');
            } catch (error) {
                console.warn('自动重连失败:', error);
                localStorage.removeItem('lastWalletId');
            }
        }

        // 安全事件绑定
        function safeAddEventListener(element, event, handler) {
            if (element) {
                element.addEventListener(event, handler);
            } else {
                console.debug(`元素 ${event} 未找到，跳过事件绑定`);
            }
        }

        // ========== 选项卡切换 ==========
        const tabBtns = document.querySelectorAll('.tab-btn');
        const panels = {
            main: document.getElementById('main-panel'),
            contract: document.getElementById('contract-panel')
        };
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                Object.values(panels).forEach(p => p.classList.remove('active'));
                if (panels[tab]) panels[tab].classList.add('active');
            });
        });

        // ========== 通用请求函数 ==========
        async function apiCall(endpoint, options = {}, mockGenerator = null) {
            if (isMockMode() && mockGenerator) {
                return new Promise(resolve => setTimeout(() => resolve(mockGenerator()), 600));
            } else if (!isMockMode()) {
                const base = getApiBase();
                const url = `${base}${endpoint}`;
                const defaultOptions = {
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'omit'
                };
                if (options.body instanceof FormData) delete defaultOptions.headers['Content-Type'];
                const fetchOptions = { ...defaultOptions, ...options };
                try {
                    const response = await fetch(url, fetchOptions);
                    if (!response.ok) {
                        const errText = await response.text();
                        let detail = '';
                        try {
                            const errJson = JSON.parse(errText);
                            detail = errJson.message || errJson.error || errText;
                        } catch {
                            detail = errText;
                        }
                        throw new Error(`HTTP ${response.status}: ${detail}`);
                    }
                    return await response.json();
                } catch (err) {
                    if (err.message.includes('Failed to fetch') || err.name === 'TypeError') {
                        throw new Error(`Failed to fetch - 无法连接到服务器。请检查后端是否运行，或尝试点击"网络诊断"。`);
                    }
                    throw new Error(`请求失败: ${err.message}`);
                }
            } else {
                return { info: '模拟模式无数据' };
            }
        }

        // ========== 模拟数据生成器 ==========
        function mockUpload(fileName) {
            return { success: true, message: `模拟上传成功: ${fileName}`, url: `https://mock.storage/${Date.now()}/${fileName}` };
        }
        function mockBalance(address) {
            const eth = (Math.random() * 3 + 0.1).toFixed(4);
            return { address, balance: `${eth} ETH`, wei: (parseFloat(eth) * 1e18).toFixed(0) };
        }
        function mockDeploy(from) {
            return {
                transactionHash: '0x' + Math.random().toString(16).substring(2, 18) + '1234',
                contractAddress: '0x' + Math.random().toString(16).substring(2, 10) + 'abcdef',
                from: from,
                message: '模拟部署成功'
            };
        }
        function mockTransactionDetail(hash) {
            return {
                hash: hash,
                from: account || '0x1234567890123456789012345678901234567890',
                to: '0x0987654321098765432109876543210987654321',
                value: '0.01 ETH',
                gasUsed: '21000',
                blockNumber: 12345678,
                status: 'confirmed',
                input: '0x'
            };
        }

        // ========== 主面板功能绑定 ==========
        safeAddEventListener(uploadBtn, 'click', async () => {
            const file = fileInput.files[0];
            if (!file) { setResult(uploadResult, '请先选择文件', true); return; }
            const rpcUrl = getRpcUrl();
            const privateKey = getPrivateKey();
            const abi = abiInput ? abiInput.value.trim() : '';
            const bytecode = bytecodeInput ? bytecodeInput.value.trim() : '';

            uploadBtn.disabled = true;
            setResult(uploadResult, '上传中...');
            try {
                let result;
                if (isMockMode()) {
                    result = await apiCall('/upload', {}, () => mockUpload(file.name));
                } else {
                    const formData = new FormData();
                    formData.append('file', file);
                    if (privateKey) formData.append('privateKey', privateKey);
                    if (rpcUrl) formData.append('url', rpcUrl);
                    if (abi) formData.append('abi', abi);
                    if (bytecode) formData.append('bytecode', bytecode);
                    result = await apiCall('/upload', { method: 'POST', body: formData }, null);
                }
                setResult(uploadResult, result);
            } catch (err) { setResult(uploadResult, err.message, true); } 
            finally { uploadBtn.disabled = false; }
        });

        safeAddEventListener(queryBalanceBtn, 'click', async () => {
            if (!account) {
                setResult(balanceResult, '请先连接钱包', true);
                return;
            }
            let address = balanceAddressInput ? balanceAddressInput.value.trim() || account : account;
            if (!address) { setResult(balanceResult, '请输入地址', true); return; }
            queryBalanceBtn.disabled = true;
            setResult(balanceResult, '查询中...');
            try {
                const rpcUrl = getRpcUrl();
                if (rpcUrl) {
                    const endpoint = `/balance/${address}` + (rpcUrl ? `?url=${encodeURIComponent(rpcUrl)}` : '');
                    const result = await apiCall(endpoint, {}, () => mockBalance(address));
                    setResult(balanceResult, result);
                } else {
                    const balanceWei = await provider.getBalance(address);
                    const balanceEth = ethers.utils.formatEther(balanceWei);
                    setResult(balanceResult, { address, balance: `${balanceEth} ETH`, wei: balanceWei.toString() });
                }
            } catch (err) {
                setResult(balanceResult, `查询失败: ${err.message}`, true);
            } finally {
                queryBalanceBtn.disabled = false;
            }
        });

        // 部署合约
        safeAddEventListener(deployBtn, 'click', async () => {
            const privateKey = getPrivateKey();

            if (isMockMode()) {
                deployBtn.disabled = true;
                setResult(deployResult, '模拟部署中...');
                setTimeout(() => {
                    setResult(deployResult, mockDeploy(account || '0x1234...'));
                    deployBtn.disabled = false;
                }, 600);
                return;
            }

            if (privateKey) {
                deployBtn.disabled = true;
                setResult(deployResult, '正在准备后端部署...');

                let bytecode = bytecodeInput ? bytecodeInput.value.trim() : '';
                const abiText = abiInput ? abiInput.value.trim() : '';
                const argsText = argsInput ? argsInput.value.trim() : '';

                if (!bytecode || !abiText) {
                    setResult(deployResult, 'Bytecode 和 ABI 不能为空', true);
                    deployBtn.disabled = false;
                    return;
                }

                if (!bytecode.startsWith('0x')) bytecode = '0x' + bytecode;

                const hexPart = bytecode.startsWith('0x') ? bytecode.substring(2) : bytecode;
                if (hexPart.length % 2 !== 0) {
                    setResult(deployResult, `字节码无效：十六进制部分长度为奇数 (${hexPart.length})，请检查字节码是否完整。`, true);
                    deployBtn.disabled = false;
                    return;
                }

                let abi;
                try {
                    abi = JSON.parse(abiText);
                    if (!Array.isArray(abi)) throw new Error('ABI 必须是数组');
                } catch (e) {
                    setResult(deployResult, `ABI 格式无效：${e.message}`, true);
                    deployBtn.disabled = false;
                    return;
                }

                let args = [];
                if (argsText) {
                    try {
                        args = JSON.parse(argsText);
                        if (!Array.isArray(args)) throw new Error('构造参数必须是数组');
                    } catch (e) {
                        setResult(deployResult, `构造参数格式无效：${e.message}`, true);
                        deployBtn.disabled = false;
                        return;
                    }
                }

                let from;
                try {
                    const wallet = new ethers.Wallet(privateKey);
                    from = wallet.address;
                } catch (e) {
                    setResult(deployResult, `私钥无效：${e.message}`, true);
                    deployBtn.disabled = false;
                    return;
                }

                const rpcUrl = getRpcUrl();

                try {
                    const payload = { 
                        bytecode, 
                        abi, 
                        args, 
                        privateKey, 
                        from,
                        url: rpcUrl || ''
                    };
                    const result = await apiCall('/deploy', {
                        method: 'POST',
                        body: JSON.stringify(payload)
                    });
                    setResult(deployResult, result);
                } catch (err) {
                    setResult(deployResult, `后端部署失败: ${err.message}`, true);
                } finally {
                    deployBtn.disabled = false;
                }
                return;
            }

            if (!account) {
                setResult(deployResult, '请先连接钱包或填写私钥', true);
                return;
            }
            if (!signer) {
                setResult(deployResult, '钱包签名器不可用', true);
                return;
            }

            deployBtn.disabled = true;
            setResult(deployResult, '等待钱包确认...');
            let rawBytecode = bytecodeInput ? bytecodeInput.value.trim() : '';
            const abiText = abiInput ? abiInput.value.trim() : '';
            const argsText = argsInput ? argsInput.value.trim() : '';

            if (!rawBytecode || !abiText) {
                setResult(deployResult, 'Bytecode 和 ABI 不能为空', true);
                deployBtn.disabled = false;
                return;
            }

            let cleaned = rawBytecode.replace(/[^0-9a-fA-Fx]/g, '');
            let bytecode;
            if (cleaned.startsWith('0x')) bytecode = cleaned;
            else if (cleaned.startsWith('x')) bytecode = '0' + cleaned;
            else bytecode = '0x' + cleaned;

            const hexPart = bytecode.startsWith('0x') ? bytecode.substring(2) : bytecode;
            if (hexPart.length % 2 !== 0) {
                setResult(deployResult, `字节码无效：长度为奇数`, true);
                deployBtn.disabled = false;
                return;
            }

            if (!ethers.utils.isBytesLike(bytecode)) {
                setResult(deployResult, 'Bytecode 格式无效', true);
                deployBtn.disabled = false;
                return;
            }

            let abi;
            try {
                abi = JSON.parse(abiText);
                if (!Array.isArray(abi)) throw new Error('ABI 必须是数组');
            } catch (e) {
                setResult(deployResult, `ABI 格式无效：${e.message}`, true);
                deployBtn.disabled = false;
                return;
            }

            let args = [];
            if (argsText) {
                try {
                    args = JSON.parse(argsText);
                    if (!Array.isArray(args)) throw new Error('构造参数必须是数组');
                } catch (e) {
                    setResult(deployResult, `构造参数格式无效：${e.message}`, true);
                    deployBtn.disabled = false;
                    return;
                }
            }

            try {
                const factory = new ethers.ContractFactory(abi, bytecode, signer);
                const contract = await factory.deploy(...args);
                setResult(deployResult, '交易已发送，等待确认...');
                const receipt = await contract.deployTransaction.wait();
                const result = {
                    transactionHash: receipt.transactionHash,
                    contractAddress: contract.address,
                    from: account,
                    blockNumber: receipt.blockNumber
                };
                setResult(deployResult, result);
            } catch (err) {
                console.error(err);
                setResult(deployResult, `部署失败: ${err.message}`, true);
            } finally {
                deployBtn.disabled = false;
            }
        });

        safeAddEventListener(queryTxDetailBtn, 'click', async () => {
            const hash = txHashInput ? txHashInput.value.trim() : '';
            if (!hash) { alert('请输入交易哈希'); return; }
            setResult(transactionsContainer, `正在查询交易 ${hash} 详情...`);
            if (isMockMode()) {
                setTimeout(() => setResult(transactionsContainer, mockTransactionDetail(hash)), 600);
                return;
            }
            const rpcUrl = getRpcUrl();
            const endpoint = `/transaction/${hash}` + (rpcUrl ? `?url=${encodeURIComponent(rpcUrl)}` : '');
            try {
                const result = await apiCall(endpoint, { method: 'GET' });
                setResult(transactionsContainer, result);
            } catch (err) {
                setResult(transactionsContainer, `查询失败: ${err.message}`, true);
            }
        });

        safeAddEventListener(diagnosticTrigger, 'click', () => {
            if (diagnosticPanel) diagnosticPanel.style.display = 'block';
            setResult(diagnosticResult, '点击下方按钮开始测试');
        });
        safeAddEventListener(closeDiagnosticBtn, 'click', () => {
            if (diagnosticPanel) diagnosticPanel.style.display = 'none';
        });
        safeAddEventListener(pingTestBtn, 'click', runPingTest);
        safeAddEventListener(corsTestBtn, 'click', runCorsTest);
        async function runPingTest() {
            const base = getApiBase();
            setResult(diagnosticResult, `正在测试连接 ${base}/ping ...`);
            try {
                const start = Date.now();
                await fetch(`${base}/ping`, { method: 'GET', mode: 'no-cors', cache: 'no-cache' });
                const latency = Date.now() - start;
                setResult(diagnosticResult, `✅ 服务器地址可达 (延迟 ${latency}ms)\n注：由于 no-cors 模式，无法读取具体响应，但至少服务器是启动状态。`);
            } catch (err) {
                setResult(diagnosticResult, `❌ 连接失败: ${err.message}\n• 请确认服务器地址是否正确\n• 检查服务器是否在运行\n• 可能是防火墙或网络问题`, true);
            }
        }
        async function runCorsTest() {
            const base = getApiBase();
            setResult(diagnosticResult, `正在测试 CORS 配置 (GET ${base}/balance/test) ...`);
            try {
                const response = await fetch(`${base}/balance/test`, { method: 'GET' });
                if (response.ok) {
                    const data = await response.json();
                    setResult(diagnosticResult, `✅ CORS 配置正确，服务器返回: ${JSON.stringify(data)}`);
                } else {
                    setResult(diagnosticResult, `⚠️ 服务器返回错误状态 ${response.status}，但CORS头可能已配置。`);
                }
            } catch (err) {
                if (err.message.includes('Failed to fetch')) {
                    setResult(diagnosticResult, `❌ CORS 可能被拦截或服务器无响应\n• 检查浏览器控制台是否有具体CORS错误\n• 后端需要添加响应头: Access-Control-Allow-Origin: * 或您的域名\n• 如果使用Java，可在过滤器或配置中添加`, true);
                } else {
                    setResult(diagnosticResult, `❌ ${err.message}`, true);
                }
            }
        }

        safeAddEventListener(loadBytecodeFileBtn, 'click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.bin,.txt';
            input.onchange = async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                    const content = await readFileAsText(file);
                    if (bytecodeInput) bytecodeInput.value = content.replace(/\s/g, '');
                } catch (err) {
                    alert('读取文件失败');
                }
            };
            input.click();
        });
        safeAddEventListener(loadAbiFileBtn, 'click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.abi,.json,.txt';
            input.onchange = async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                    const content = await readFileAsText(file);
                    const json = JSON.parse(content);
                    if (abiInput) abiInput.value = JSON.stringify(json, null, 2);
                } catch (err) {
                    alert('文件不是有效的JSON格式，将直接填充文本');
                    if (abiInput) abiInput.value = content;
                }
            };
            input.click();
        });

        // ========== 合约面板功能绑定 ==========
        function loadSavedContracts() {
            const saved = localStorage.getItem('savedContracts');
            return saved ? JSON.parse(saved) : [];
        }
        function saveContracts(contracts) {
            localStorage.setItem('savedContracts', JSON.stringify(contracts));
        }
        function updateContractSelect() {
            const contracts = loadSavedContracts();
            if (!savedContractsSelect) return;
            savedContractsSelect.innerHTML = '<option value="">-- 选择保存的合约地址 --</option>';
            contracts.forEach(addr => {
                const option = document.createElement('option');
                option.value = addr;
                option.textContent = addr;
                savedContractsSelect.appendChild(option);
            });
        }
        updateContractSelect();

        safeAddEventListener(saveContractBtn, 'click', () => {
            const addr = contractAddressInput ? contractAddressInput.value.trim() : '';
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

        safeAddEventListener(deleteContractBtn, 'click', () => {
            const selected = savedContractsSelect ? savedContractsSelect.value : '';
            if (!selected) return;
            let contracts = loadSavedContracts();
            contracts = contracts.filter(a => a !== selected);
            saveContracts(contracts);
            updateContractSelect();
        });

        safeAddEventListener(savedContractsSelect, 'change', () => {
            const selected = savedContractsSelect ? savedContractsSelect.value : '';
            if (selected && contractAddressInput) {
                contractAddressInput.value = selected;
            }
        });

        safeAddEventListener(contractUploadBtn, 'click', async () => {
            if (!account) {
                setResult(contractUploadResult, '请先连接钱包', true);
                return;
            }
            const file = contractFileInput ? contractFileInput.files[0] : null;
            if (!file) {
                setResult(contractUploadResult, '请选择文件', true);
                return;
            }
            const contractAddress = contractAddressInput ? contractAddressInput.value.trim() : '';
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(contractUploadResult, '合约地址无效', true);
                return;
            }
            contractUploadBtn.disabled = true;
            setResult(contractUploadResult, '正在计算文件哈希...');
            try {
                const fileBuffer = await readFileAsArrayBuffer(file);
                const fileHash = ethers.utils.keccak256(new Uint8Array(fileBuffer));
                const fileName = file.name;
                const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, signer);
                setResult(contractUploadResult, '等待钱包确认...');
                const tx = await contract.uploadFile(fileHash, fileName);
                setResult(contractUploadResult, '交易已发送，等待确认...');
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
                    setResult(contractUploadResult, result);
                } else {
                    setResult(contractUploadResult, { transactionHash: receipt.transactionHash, message: '上传成功，但未找到事件' });
                }
            } catch (err) {
                console.error(err);
                setResult(contractUploadResult, `上传失败: ${err.message}`, true);
            } finally {
                contractUploadBtn.disabled = false;
            }
        });

        safeAddEventListener(contractQueryBtn, 'click', async () => {
            if (!account) {
                setResult(contractQueryResult, '请先连接钱包', true);
                return;
            }
            const fileHash = contractFileHashInput ? contractFileHashInput.value.trim() : '';
            if (!fileHash) {
                setResult(contractQueryResult, '请输入文件哈希', true);
                return;
            }
            if (!fileHash.startsWith('0x') || fileHash.length !== 66) {
                setResult(contractQueryResult, '文件哈希必须是 0x 开头的 32 字节哈希（长度66）', true);
                return;
            }
            const contractAddress = contractAddressInput ? contractAddressInput.value.trim() : '';
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(contractQueryResult, '合约地址无效', true);
                return;
            }
            contractQueryBtn.disabled = true;
            setResult(contractQueryResult, '查询中...');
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
                setResult(contractQueryResult, result);
            } catch (err) {
                console.error(err);
                setResult(contractQueryResult, `查询失败: ${err.message}`, true);
            } finally {
                contractQueryBtn.disabled = false;
            }
        });

        safeAddEventListener(transferBtn, 'click', async () => {
            if (!account) {
                setResult(transferResult, '请先连接钱包', true);
                return;
            }
            const fileHash = transferFileHashInput ? transferFileHashInput.value.trim() : '';
            if (!fileHash) {
                setResult(transferResult, '请输入文件哈希', true);
                return;
            }
            if (!fileHash.startsWith('0x') || fileHash.length !== 66) {
                setResult(transferResult, '文件哈希必须是 0x 开头的 32 字节哈希（长度66）', true);
                return;
            }
            const newOwner = newOwnerInput ? newOwnerInput.value.trim() : '';
            if (!ethers.utils.isAddress(newOwner)) {
                setResult(transferResult, '新所有者地址无效', true);
                return;
            }
            const contractAddress = contractAddressInput ? contractAddressInput.value.trim() : '';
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
                setResult(transferResult, `转移失败: ${err.message}`, true);
            } finally {
                transferBtn.disabled = false;
            }
        });

        // ========== 查询按上传者 ==========
        async function fetchUserFiles(userAddress) {
            const contractAddress = contractAddressInput ? contractAddressInput.value.trim() : '';
            if (!ethers.utils.isAddress(contractAddress)) throw new Error('合约地址无效');
            const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
            return await contract.getUserFiles(userAddress);
        }

        safeAddEventListener(getUserFilesBtn, 'click', async () => {
            if (!account) {
                setResult(userFilesResult, '请先连接钱包', true);
                return;
            }
            let userAddress = userAddressInput ? userAddressInput.value.trim() || account : account;
            if (!ethers.utils.isAddress(userAddress)) {
                setResult(userFilesResult, '用户地址无效', true);
                return;
            }
            const contractAddress = contractAddressInput ? contractAddressInput.value.trim() : '';
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(userFilesResult, '合约地址无效', true);
                return;
            }
            getUserFilesBtn.disabled = true;
            if (refreshUserFilesBtn) refreshUserFilesBtn.disabled = true;
            setResult(userFilesResult, '查询中...');
            try {
                const fileHashes = await fetchUserFiles(userAddress);
                if (fileHashes.length === 0) {
                    setResult(userFilesResult, { message: '该用户没有上传过文件', count: 0 });
                } else {
                    const list = fileHashes.map(h => h.toString());
                    const result = {
                        user: userAddress,
                        count: list.length,
                        fileHashes: list
                    };
                    // 构建可点击的列表
                    const container = userFilesResult;
                    while (container.firstChild) container.removeChild(container.firstChild);
                    const summary = document.createElement('div');
                    summary.style.marginBottom = '0.5rem';
                    summary.textContent = `共找到 ${list.length} 个上传的文件`;
                    container.appendChild(summary);
                    const listDiv = document.createElement('div');
                    listDiv.style.display = 'flex';
                    listDiv.style.flexDirection = 'column';
                    listDiv.style.gap = '0.5rem';
                    list.forEach(hash => {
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
                            contractFileHashInput.value = hash;
                            contractQueryBtn.click();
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

        // ========== 新增：按所有者查询 ==========
        safeAddEventListener(getOwnedFilesBtn, 'click', async () => {
            if (!account) {
                setResult(userFilesResult, '请先连接钱包', true);
                return;
            }
            let targetAddress = userAddressInput ? userAddressInput.value.trim() || account : account;
            if (!ethers.utils.isAddress(targetAddress)) {
                setResult(userFilesResult, '用户地址无效', true);
                return;
            }
            const contractAddress = contractAddressInput ? contractAddressInput.value.trim() : '';
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(userFilesResult, '合约地址无效', true);
                return;
            }

            getOwnedFilesBtn.disabled = true;
            getUserFilesBtn.disabled = true;
            if (refreshUserFilesBtn) refreshUserFilesBtn.disabled = true;
            setResult(userFilesResult, '正在扫描所有文件，请稍候...');

            try {
                const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
                // 获取所有 FileUploaded 事件
                const filter = contract.filters.FileUploaded();
                // 从部署区块开始查询，假设部署在区块 0，实际可调整
                const currentBlock = await provider.getBlockNumber();
                // 为了性能，可以限定起始块，例如从部署块开始，这里使用 0
                const events = await contract.queryFilter(filter, 0, currentBlock);
                const allFileHashes = [...new Set(events.map(e => e.args.fileHash))];

                if (allFileHashes.length === 0) {
                    setResult(userFilesResult, { message: '合约中暂无文件记录' });
                    return;
                }

                // 分批查询每个文件的 owner
                const batchSize = 10;
                const ownedFiles = [];
                for (let i = 0; i < allFileHashes.length; i += batchSize) {
                    const batch = allFileHashes.slice(i, i + batchSize);
                    const promises = batch.map(hash => contract.getFileInfo(hash));
                    const results = await Promise.all(promises);
                    results.forEach((info, idx) => {
                        if (info.owner.toLowerCase() === targetAddress.toLowerCase()) {
                            ownedFiles.push({
                                hash: batch[idx],
                                fileName: info.fileName,
                                uploader: info.uploader,
                                timestamp: info.timestamp,
                                owner: info.owner
                            });
                        }
                    });
                    // 更新进度（可选）
                    if (i + batchSize < allFileHashes.length) {
                        setResult(userFilesResult, `已扫描 ${Math.min(i + batchSize, allFileHashes.length)} / ${allFileHashes.length} 个文件，找到 ${ownedFiles.length} 个...`);
                    }
                }

                if (ownedFiles.length === 0) {
                    setResult(userFilesResult, { message: '该地址未拥有任何文件', count: 0 });
                } else {
                    // 显示结果
                    const container = userFilesResult;
                    while (container.firstChild) container.removeChild(container.firstChild);
                    const summary = document.createElement('div');
                    summary.style.marginBottom = '0.5rem';
                    summary.textContent = `共找到 ${ownedFiles.length} 个拥有的文件`;
                    container.appendChild(summary);
                    const listDiv = document.createElement('div');
                    listDiv.style.display = 'flex';
                    listDiv.style.flexDirection = 'column';
                    listDiv.style.gap = '0.5rem';
                    ownedFiles.forEach(file => {
                        const row = document.createElement('div');
                        row.style.display = 'flex';
                        row.style.gap = '0.5rem';
                        row.style.alignItems = 'center';
                        const span = document.createElement('span');
                        span.style.fontFamily = 'monospace';
                        span.style.fontSize = '0.8rem';
                        span.style.wordBreak = 'break-all';
                        span.style.flex = '1';
                        span.textContent = `${file.hash} (${file.fileName})`;
                        const btn = document.createElement('button');
                        btn.className = 'button-outline';
                        btn.style.padding = '0.2rem 0.5rem';
                        btn.style.fontSize = '0.8rem';
                        btn.textContent = '查询';
                        btn.onclick = () => {
                            contractFileHashInput.value = file.hash;
                            contractQueryBtn.click();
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
                getOwnedFilesBtn.disabled = false;
                getUserFilesBtn.disabled = false;
                if (refreshUserFilesBtn) refreshUserFilesBtn.disabled = false;
            }
        });

        safeAddEventListener(refreshUserFilesBtn, 'click', () => {
            if (account) {
                if (userAddressInput) userAddressInput.value = account;
                // 默认触发按上传者查询（可改为其他逻辑，这里按上传者）
                getUserFilesBtn.click();
            }
        });

        // ========== Etherscan 交易历史功能（V2 版本，API Key 必填） ==========
        async function fetchContractTxs(page = 1) {
            const contractAddress = contractAddressInput ? contractAddressInput.value.trim() : '';
            if (!ethers.utils.isAddress(contractAddress)) {
                setResult(contractTxsResult, '❌ 请输入有效的合约地址', true);
                return;
            }

            const apiKey = etherscanApiKey.value.trim();
            if (!apiKey) {
                setResult(contractTxsResult, '❌ 请填写 Etherscan API Key', true);
                return;
            }

            const network = etherscanNetworkSelect.value; // 'api', 'api-sepolia', 'api-goerli'
            
            const chainIdMap = {
                'api': '1',
                'api-sepolia': '11155111',
                'api-goerli': '5'
            };
            const chainId = chainIdMap[network] || '1';

            const baseUrl = `https://api.etherscan.io/v2/api`;

            const params = new URLSearchParams({
                chainid: chainId,
                module: 'account',
                action: 'txlist',
                address: contractAddress,
                page: page,
                offset: 50,
                sort: 'desc',
                apikey: apiKey
            });

            const url = `${baseUrl}?${params.toString()}`;
            console.log('请求URL:', url);

            setResult(contractTxsResult, '加载中...');
            try {
                const response = await fetch(url);
                const data = await response.json();
                if (data.status === '1') {
                    const txs = data.result;
                    totalPages = Math.ceil(data.totalCount / 50) || 1;
                    displayTxs(txs, page);
                    currentPage = page;
                    updatePaginationButtons();
                } else {
                    setResult(contractTxsResult, `❌ Etherscan 错误: ${data.message || data.result}`, true);
                }
            } catch (err) {
                setResult(contractTxsResult, `❌ 请求失败: ${err.message}`, true);
            }
        }

        function displayTxs(txs, page) {
            if (txs.length === 0) {
                setResult(contractTxsResult, '该地址没有交易记录');
                return;
            }

            const container = contractTxsResult;
            while (container.firstChild) container.removeChild(container.firstChild);

            const table = document.createElement('table');
            table.style.width = '100%';
            table.style.borderCollapse = 'collapse';
            table.style.fontSize = '0.85rem';

            // 表头
            const thead = document.createElement('thead');
            thead.innerHTML = `
                <tr>
                    <th>交易哈希</th>
                    <th>区块</th>
                    <th>时间</th>
                    <th>发送方</th>
                    <th>接收方</th>
                    <th>金额(ETH)</th>
                </tr>
            `;
            table.appendChild(thead);

            const network = etherscanNetworkSelect.value;
            let explorerDomain = 'etherscan.io';
            if (network === 'api-sepolia') {
                explorerDomain = 'sepolia.etherscan.io';
            } else if (network === 'api-goerli') {
                explorerDomain = 'goerli.etherscan.io';
            }

            const tbody = document.createElement('tbody');
            txs.forEach(tx => {
                const row = document.createElement('tr');
                row.style.borderBottom = '1px solid #e2e8f0';
                row.style.padding = '0.5rem';

                const valueEth = ethers.utils.formatEther(tx.value);
                const date = new Date(tx.timeStamp * 1000).toLocaleString();

                row.innerHTML = `
                    <td style="padding: 0.5rem;"><a href="https://${explorerDomain}/tx/${tx.hash}" target="_blank" title="${tx.hash}">${tx.hash.slice(0,10)}…</a></td>
                    <td style="padding: 0.5rem;">${tx.blockNumber}</td>
                    <td style="padding: 0.5rem;">${date}</td>
                    <td style="padding: 0.5rem;"><a href="https://${explorerDomain}/address/${tx.from}" target="_blank" title="${tx.from}">${tx.from.slice(0,8)}…</a></td>
                    <td style="padding: 0.5rem;"><a href="https://${explorerDomain}/address/${tx.to}" target="_blank" title="${tx.to}">${tx.to ? tx.to.slice(0,8) + '…' : '创建合约'}</a></td>
                    <td style="padding: 0.5rem;">${parseFloat(valueEth).toFixed(6)}</td>
                `;
                tbody.appendChild(row);
            });
            table.appendChild(tbody);
            container.appendChild(table);
        }

        function updatePaginationButtons() {
            if (totalPages > 1) {
                if (currentPage > 1) {
                    prevPageBtn.style.display = 'inline-block';
                } else {
                    prevPageBtn.style.display = 'none';
                }
                if (currentPage < totalPages) {
                    nextPageBtn.style.display = 'inline-block';
                } else {
                    nextPageBtn.style.display = 'none';
                }
                pageInfo.textContent = `第 ${currentPage} 页 / 共 ${totalPages} 页`;
                pageInfo.style.display = 'inline';
            } else {
                prevPageBtn.style.display = 'none';
                nextPageBtn.style.display = 'none';
                pageInfo.textContent = '';
            }
        }

        safeAddEventListener(fetchContractTxsBtn, 'click', () => fetchContractTxs(1));
        safeAddEventListener(prevPageBtn, 'click', () => fetchContractTxs(currentPage - 1));
        safeAddEventListener(nextPageBtn, 'click', () => fetchContractTxs(currentPage + 1));

        // ========== 绑定连接按钮事件 ==========
        safeAddEventListener(connectBtn, 'click', showWalletSelector);
        safeAddEventListener(disconnectBtn, 'click', disconnectWallet);
        safeAddEventListener(refreshWalletsBtn, 'click', refreshWalletList);
        safeAddEventListener(closeModalBtn, 'click', () => {
            if (walletSelectorModal) walletSelectorModal.style.display = 'none';
        });

        // ========== 初始化 ==========
        detectedWallets = await detectWallets();
        await autoConnect();

        if (window.ethereum) {
            window.ethereum.on('accountsChanged', (accounts) => {
                if (accounts.length === 0) disconnectWallet();
                else location.reload();
            });
        }
    });
})();