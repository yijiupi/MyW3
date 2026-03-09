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
        const apiBaseInput = document.getElementById('apiBaseInput');
        const rpcUrlInput = document.getElementById('rpcUrlInput');
        const privateKeyInput = document.getElementById('privateKeyInput');
        const mockCheckbox = document.getElementById('mockCheckbox');
        const walletSelectorModal = document.getElementById('walletSelectorModal');
        const walletListDiv = document.getElementById('walletList');
        const walletCountSpan = document.getElementById('walletCount');
        const refreshWalletsBtn = document.getElementById('refreshWalletsBtn');
        const closeModalBtn = document.getElementById('closeModalBtn');

        const diagnosticTrigger = document.getElementById('diagnosticTrigger');
        const diagnosticPanel = document.getElementById('diagnosticPanel');
        const diagnosticResult = document.getElementById('diagnosticResult');
        const pingTestBtn = document.getElementById('pingTestBtn');
        const corsTestBtn = document.getElementById('corsTestBtn');
        const closeDiagnosticBtn = document.getElementById('closeDiagnosticBtn');

        // 合约数据输入
        const bytecodeInput = document.getElementById('bytecodeInput');
        const abiInput = document.getElementById('abiInput');
        const argsInput = document.getElementById('argsInput');
        const loadBytecodeFileBtn = document.getElementById('loadBytecodeFileBtn');
        const loadAbiFileBtn = document.getElementById('loadAbiFileBtn');

        // 文件上链（后端）
        const fileInput = document.getElementById('fileInput');
        const uploadBtn = document.getElementById('uploadBtn');
        const uploadResult = document.getElementById('uploadResult');
        
        // 余额查询
        const balanceAddressInput = document.getElementById('balanceAddressInput');
        const queryBalanceBtn = document.getElementById('queryBalanceBtn');
        const balanceResult = document.getElementById('balanceResult');
        
        // 部署合约
        const deployBtn = document.getElementById('deployBtn');
        const deployResult = document.getElementById('deployResult');
        
        // 交易明细
        const txHashInput = document.getElementById('txHashInput');
        const queryTxDetailBtn = document.getElementById('queryTxDetailBtn');
        const transactionsContainer = document.getElementById('transactionsContainer');
        const fetchTxsBtn = document.getElementById('fetchTxsBtn');

        // --- 复制地址功能 ---
        if (copyAddressIcon) {
            copyAddressIcon.addEventListener('click', function() {
                const address = accountDisplay.childNodes[0]?.nodeValue?.trim() || account;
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

        // --- 辅助函数：安全设置结果（避免 innerHTML）---
        function setResult(container, data, isError = false) {
            while (container.firstChild) container.removeChild(container.firstChild);
            if (isError) {
                const errorSpan = document.createElement('span');
                errorSpan.style.color = '#b91c1c';
                errorSpan.textContent = `❌ ${data}`;
                container.appendChild(errorSpan);
                if (data.includes('Failed to fetch') || data.includes('NetworkError')) {
                    const detailDiv = document.createElement('div');
                    detailDiv.className = 'error-detail';
                    const strong = document.createElement('strong');
                    strong.textContent = '⚠️ 无法连接到后端';
                    detailDiv.appendChild(strong);
                    detailDiv.appendChild(document.createElement('br'));
                    const lines = [
                        `• 请确认后端服务是否已启动 (当前地址: ${getApiBase()})`,
                        '• 检查接口地址是否正确',
                        '• 可能存在CORS问题，点击顶部"网络诊断"测试',
                        '• 临时开启模拟模式验证页面功能'
                    ];
                    lines.forEach(line => {
                        detailDiv.appendChild(document.createTextNode(line));
                        detailDiv.appendChild(document.createElement('br'));
                    });
                    container.appendChild(detailDiv);
                }
            } else {
                if (typeof data === 'object') {
                    const pre = document.createElement('pre');
                    pre.style.margin = '0';
                    pre.style.fontFamily = 'monospace';
                    pre.style.whiteSpace = 'pre-wrap';
                    pre.style.wordBreak = 'break-word';
                    pre.textContent = JSON.stringify(data, null, 2);
                    container.appendChild(pre);

                    // 如果是交易明细容器，添加复制按钮
                    if (container.id === 'transactionsContainer') {
                        container.style.position = 'relative';
                        const copyBtn = document.createElement('span');
                        copyBtn.className = 'copy-icon';
                        copyBtn.textContent = '📋';
                        copyBtn.title = '复制结果';
                        copyBtn.style.position = 'absolute';
                        copyBtn.style.top = '8px';
                        copyBtn.style.right = '12px';
                        copyBtn.style.cursor = 'pointer';
                        copyBtn.style.fontSize = '1.2rem';
                        copyBtn.style.color = '#4b5563';
                        copyBtn.style.transition = 'color 0.2s';
                        copyBtn.onmouseover = () => copyBtn.style.color = '#1e293b';
                        copyBtn.onmouseout = () => copyBtn.style.color = '#4b5563';
                        copyBtn.onclick = () => {
                            navigator.clipboard.writeText(pre.textContent).then(() => {
                                const original = copyBtn.textContent;
                                copyBtn.textContent = '✅';
                                setTimeout(() => {
                                    copyBtn.textContent = original;
                                }, 1000);
                            }).catch(err => {
                                console.error('复制失败:', err);
                                alert('复制失败，请手动复制');
                            });
                        };
                        container.appendChild(copyBtn);
                    }
                } else {
                    container.textContent = data;
                }
            }
        }

        function getApiBase() {
            return apiBaseInput.value.trim().replace(/\/$/, '');
        }

        function getRpcUrl() {
            return rpcUrlInput.value.trim();
        }

        function getPrivateKey() {
            return privateKeyInput.value.trim();
        }

        function isMockMode() {
            return mockCheckbox.checked;
        }

        function getRpcProvider() {
            const url = getRpcUrl();
            if (!url) return null;
            try {
                return new ethers.providers.JsonRpcProvider(url);
            } catch (e) {
                console.warn('无效的 RPC URL', e);
                return null;
            }
        }

        // --- 模拟数据生成器 ---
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
        function mockTransactions(address) {
            return [
                { hash: '0x9a8b...3f2e', from: address, to: '0x742d...44e', value: '0.05 ETH', status: 'confirmed' },
                { hash: '0xbf3c...8a1d', from: '0x1234...abcd', to: address, value: '0.12 ETH', status: 'confirmed' },
                { hash: '0xdd42...5e7a', from: address, to: '0x9876...efgh', value: '0.0 ETH', status: 'pending' }
            ];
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

        // --- 通用请求函数（增强错误信息）---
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

        // --- 文件读取辅助函数 ---
        function readFileAsText(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = (e) => reject(e);
                reader.readAsText(file);
            });
        }

        // 加载Bytecode文件（.bin）
        if (loadBytecodeFileBtn) {
            loadBytecodeFileBtn.addEventListener('click', () => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.bin,.txt';
                input.onchange = async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                        const content = await readFileAsText(file);
                        const cleanContent = content.replace(/\s/g, '');
                        bytecodeInput.value = cleanContent;
                    } catch (err) {
                        alert('读取文件失败');
                    }
                };
                input.click();
            });
        }

        // 加载ABI文件（.abi 或 .json）
        if (loadAbiFileBtn) {
            loadAbiFileBtn.addEventListener('click', () => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.abi,.json,.txt';
                input.onchange = async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                        const content = await readFileAsText(file);
                        const json = JSON.parse(content);
                        abiInput.value = JSON.stringify(json, null, 2);
                    } catch (err) {
                        alert('文件不是有效的JSON格式，将直接填充文本');
                        abiInput.value = content;
                    }
                };
                input.click();
            });
        }

        // --- 网络诊断 ---
        window.showDiagnostic = function() {
            diagnosticPanel.style.display = 'block';
            setResult(diagnosticResult, '点击下方按钮开始测试');
        };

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

        // --- 钱包检测（增强版，返回Promise）---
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

                    // 去重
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

                // 保存用户选择到 localStorage
                localStorage.setItem('lastWalletId', selected.rdns !== 'unknown' ? selected.rdns : selected.name);

                // 更新显示：地址 + 复制图标
                accountDisplay.innerHTML = `${account.slice(0, 6)}...${account.slice(-4)} <span id="copyAddressIcon" class="copy-icon" title="复制地址">📋</span>`;
                // 重新绑定复制事件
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

                networkDisplay.textContent = network.name ? `🌐 ${network.name}` : `链ID: ${network.chainId}`;
                connectedWalletNameSpan.textContent = `已连接: ${currentWalletName}`;
                connectedWalletNameSpan.style.display = 'inline-block';

                if (uploadBtn) uploadBtn.disabled = false;
                if (queryBalanceBtn) queryBalanceBtn.disabled = false;
                if (deployBtn) deployBtn.disabled = false;
                if (fetchTxsBtn) fetchTxsBtn.disabled = false;
                if (txHashInput) txHashInput.disabled = false;
                if (queryTxDetailBtn) queryTxDetailBtn.disabled = false;
                if (balanceAddressInput) balanceAddressInput.value = account;

                selectedProvider.on('accountsChanged', (accounts) => {
                    if (accounts.length === 0) disconnectWallet();
                    else {
                        account = accounts[0];
                        accountDisplay.innerHTML = `${account.slice(0, 6)}...${account.slice(-4)} <span id="copyAddressIcon" class="copy-icon" title="复制地址">📋</span>`;
                        // 重新绑定事件
                        const newIcon = document.getElementById('copyAddressIcon');
                        if (newIcon) {
                            newIcon.addEventListener('click', function() {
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
                        if (balanceAddressInput) balanceAddressInput.value = account;
                    }
                });
                selectedProvider.on('chainChanged', () => location.reload());
                selectedProvider.on('disconnect', disconnectWallet);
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

            if (uploadBtn) uploadBtn.disabled = true;
            if (queryBalanceBtn) queryBalanceBtn.disabled = true;
            if (deployBtn) deployBtn.disabled = true;
            if (fetchTxsBtn) fetchTxsBtn.disabled = true;
            if (txHashInput) txHashInput.disabled = true;
            if (queryTxDetailBtn) queryTxDetailBtn.disabled = true;
            if (balanceAddressInput) balanceAddressInput.value = '';

            // 清除保存的钱包ID
            localStorage.removeItem('lastWalletId');
        }

        // --- 自动重连（尝试恢复上次选择的钱包）---
        async function autoConnect() {
            if (!window.ethereum) return;
            const lastWalletId = localStorage.getItem('lastWalletId');
            if (lastWalletId && detectedWallets.length > 0) {
                const lastWallet = detectedWallets.find(w => (w.rdns === lastWalletId) || (w.name === lastWalletId));
                if (lastWallet) {
                    try {
                        await selectWallet(lastWallet.rdns !== 'unknown' ? lastWallet.rdns : lastWallet.name);
                        return; // 成功恢复
                    } catch (error) {
                        console.warn('恢复上次钱包失败', error);
                        // 失败时保持断开
                    }
                }
            }
            // 没有上次记录或恢复失败，保持断开状态
        }

        function safeAddEventListener(element, event, handler) {
            if (element) element.addEventListener(event, handler);
            else console.debug(`元素未找到，跳过事件绑定: ${event}`);
        }

        safeAddEventListener(connectBtn, 'click', showWalletSelector);
        safeAddEventListener(disconnectBtn, 'click', disconnectWallet);
        safeAddEventListener(refreshWalletsBtn, 'click', refreshWalletList);
        safeAddEventListener(closeModalBtn, 'click', () => walletSelectorModal.style.display = 'none');

        safeAddEventListener(diagnosticTrigger, 'click', () => {
            diagnosticPanel.style.display = 'block';
            setResult(diagnosticResult, '点击下方按钮开始测试');
        });
        safeAddEventListener(closeDiagnosticBtn, 'click', () => diagnosticPanel.style.display = 'none');
        safeAddEventListener(pingTestBtn, 'click', runPingTest);
        safeAddEventListener(corsTestBtn, 'click', runCorsTest);

        // --- 文件上链接口（中心化存储）---
        safeAddEventListener(uploadBtn, 'click', async () => {
            const file = fileInput.files[0];
            if (!file) { setResult(uploadResult, '请先选择文件', true); return; }
            const rpcUrl = getRpcUrl();
            const privateKey = getPrivateKey();
            const abi = abiInput.value.trim();
            const bytecode = bytecodeInput.value.trim();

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

        // --- 查询余额：必须连接钱包，根据RPC URL选择查询方式 ---
        safeAddEventListener(queryBalanceBtn, 'click', async () => {
            if (!account) {
                setResult(balanceResult, '请先连接钱包', true);
                return;
            }

            let address = balanceAddressInput.value.trim() || account;
            if (!address) {
                setResult(balanceResult, '请输入地址', true);
                return;
            }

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

        // --- 部署合约（双模式：私钥走后端，无私钥走钱包）---
        safeAddEventListener(deployBtn, 'click', async () => {
            const privateKey = getPrivateKey();

            if (privateKey) {
                if (!account && !isMockMode()) {
                    setResult(deployResult, '未连接钱包，但私钥部署不需要钱包，继续...', false);
                }
                deployBtn.disabled = true;
                setResult(deployResult, '正在准备后端部署...');

                let bytecode = bytecodeInput.value.trim();
                const abiText = abiInput.value.trim();
                const argsText = argsInput.value.trim();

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

            // --- 无私钥，使用钱包部署 ---
            if (!account) {
                setResult(deployResult, '请先连接钱包或填写私钥', true);
                return;
            }
            if (!signer) {
                setResult(deployResult, '钱包签名器不可用', true);
                return;
            }

            deployBtn.disabled = true;

            if (isMockMode()) {
                setResult(deployResult, '模拟部署中...');
                setTimeout(() => {
                    setResult(deployResult, mockDeploy(account));
                    deployBtn.disabled = false;
                }, 600);
                return;
            }

            let rawBytecode = bytecodeInput.value.trim();
            const abiText = abiInput.value.trim();
            const argsText = argsInput.value.trim();

            if (!rawBytecode) {
                setResult(deployResult, 'Bytecode 不能为空', true);
                deployBtn.disabled = false;
                return;
            }
            if (!abiText) {
                setResult(deployResult, 'ABI 不能为空', true);
                deployBtn.disabled = false;
                return;
            }

            let cleaned = rawBytecode.replace(/[^0-9a-fA-Fx]/g, '');
            let bytecode;
            if (cleaned.startsWith('0x')) {
                bytecode = cleaned;
            } else if (cleaned.startsWith('x')) {
                bytecode = '0' + cleaned;
            } else {
                bytecode = '0x' + cleaned;
            }

            const hexPart = bytecode.startsWith('0x') ? bytecode.substring(2) : bytecode;
            if (hexPart.length % 2 !== 0) {
                setResult(deployResult, `字节码无效：十六进制部分长度为奇数 (${hexPart.length})，请检查字节码是否完整。`, true);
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

            setResult(deployResult, '前端数据校验通过，等待钱包确认...');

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
                console.error('部署失败详细错误:', err);
                setResult(deployResult, `部署失败: ${err.message}`, true);
            } finally {
                deployBtn.disabled = false;
            }
        });

        // 刷新交易列表
        safeAddEventListener(fetchTxsBtn, 'click', async () => {
            if (!account) { setResult(transactionsContainer, '请先连接钱包', true); return; }
            fetchTxsBtn.disabled = true;
            setResult(transactionsContainer, '加载交易列表...');
            try {
                const result = await apiCall(`/transactions/${account}`, {}, () => mockTransactions(account));
                if (Array.isArray(result)) {
                    while (transactionsContainer.firstChild) transactionsContainer.removeChild(transactionsContainer.firstChild);
                    const ul = document.createElement('ul');
                    ul.className = 'tx-list';
                    result.forEach(tx => {
                        const li = document.createElement('li');
                        li.className = 'tx-item';
                        li.innerHTML = `<span title="${tx.hash}">${tx.hash.slice(0,10)}…</span> <span>${tx.value}</span> <span style="color:${tx.status==='confirmed'?'#16a34a':'#ca8a04'}">●</span>`;
                        ul.appendChild(li);
                    });
                    transactionsContainer.appendChild(ul);
                } else {
                    setResult(transactionsContainer, result);
                }
            } catch (err) { setResult(transactionsContainer, err.message, true); } 
            finally { fetchTxsBtn.disabled = false; }
        });

        // --- 交易明细查询（附加url参数）---
        safeAddEventListener(queryTxDetailBtn, 'click', async () => {
            const hash = txHashInput.value.trim();
            if (!hash) {
                alert('请输入交易哈希');
                return;
            }

            setResult(transactionsContainer, `正在查询交易 ${hash} 详情...`);

            if (isMockMode()) {
                setTimeout(() => {
                    setResult(transactionsContainer, mockTransactionDetail(hash));
                }, 600);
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

        // 初始化：先检测钱包，然后尝试自动重连
        detectedWallets = await detectWallets();
        autoConnect();
    });
})();