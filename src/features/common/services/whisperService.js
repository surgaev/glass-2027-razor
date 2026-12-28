const { EventEmitter } = require('events');
const { spawn, exec } = require('child_process');
const { promisify } = require('util');
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');
const crypto = require('crypto');
const { spawnAsync } = require('../utils/spawnHelper');
const { defaultWhisperModel } = require('../config/whisperModels');
const { DOWNLOAD_CHECKSUMS } = require('../config/checksums');

const execAsync = promisify(exec);

const fsPromises = fs.promises;

class WhisperService extends EventEmitter {
    constructor() {
        super();
        this.serviceName = 'WhisperService';
        // The bundled Metal backend uses shared-event APIs introduced in macOS 12.
        this.useCpuOnly = process.platform === 'darwin' && parseInt(os.release(), 10) < 21 && !!this.bundledDirectory();
        
        // 경로 및 디렉토리
        this.whisperPath = null;
        this.modelsDir = null;
        this.tempDir = null;
        
        // 세션 관리 (세션 풀 내장)
        this.sessionPool = [];
        this.pendingDownloads = new Map();
        this.verifiedAssets = new Map();
        this.activeSessions = new Map();
        this.maxSessions = 3;
        
        // 설치 상태
        this.installState = {
            isInstalled: false,
            isInitialized: false
        };
        
        // 사용 가능한 모델
        this.availableModels = {
            'whisper-tiny': {
                name: 'Tiny',
                size: '39M',
                url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin'
            },
            'whisper-base': {
                name: 'Base',
                size: '74M',
                url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin'
            },
            'whisper-small': {
                name: 'Small',
                size: '244M',
                url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin'
            },
            'whisper-large-v3-turbo-q5_0': {
                name: 'Large v3 Turbo (Q5)',
                size: '574 MB',
                url: DOWNLOAD_CHECKSUMS.whisper.models['whisper-large-v3-turbo-q5_0'].url
            },
            'whisper-medium': {
                name: 'Medium',
                size: '769M',
                url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin'
            }
        };
    }


    // Base class methods integration
    getPlatform() {
        return process.platform;
    }

    async checkCommand(command) {
        try {
            const platform = this.getPlatform();
            const checkCmd = platform === 'win32' ? 'where' : 'which';
            // Finder launches usually omit the Homebrew prefix from PATH.
            const env = platform === 'darwin'
                ? { ...process.env, PATH: [process.env.PATH, '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean).join(':') }
                : process.env;
            const { stdout } = await execAsync(`${checkCmd} ${command}`, { env });
            return stdout.trim();
        } catch (error) {
            return null;
        }
    }

    async waitForService(checkFn, maxAttempts = 30, delayMs = 1000) {
        for (let i = 0; i < maxAttempts; i++) {
            if (await checkFn()) {
                console.log(`[${this.serviceName}] Service is ready`);
                return true;
            }
            await new Promise(resolve => setTimeout(resolve, delayMs));
        }
        throw new Error(`${this.serviceName} service failed to start within timeout`);
    }

    async downloadFile(url, destination, options = {}) {
        const { 
            onProgress = null,
            headers = { 'User-Agent': 'Glass-App' },
            timeout = 300000
        } = options;

        const response = await new Promise((resolve, reject) => {
            const request = https.get(url, { headers }, resolve);
            request.setTimeout(timeout, () => request.destroy(new Error('Download timeout')));
            request.on('error', reject);
        });
        if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
            response.resume();
            const redirects = options.redirects || 0;
            if (!response.headers.location || redirects >= 8) throw new Error('Invalid download redirect');
            return this.downloadFile(new URL(response.headers.location, url), destination, {
                ...options, redirects: redirects + 1
            });
        }
        if (response.statusCode !== 200) {
            response.resume();
            throw new Error(`Download failed: ${response.statusCode}`);
        }
        const total = Number(response.headers['content-length']);
        let size = 0;
        response.on('data', chunk => {
            size += chunk.length;
            if (total) onProgress?.(Math.round(size * 100 / total), size, total);
        });
        await require('stream/promises').pipeline(response, fs.createWriteStream(destination));
        return { success: true, size };
    }

    async downloadWithRetry(url, destination, options = {}) {
        const { 
            maxRetries = 3, 
            retryDelay = 1000, 
            expectedChecksum = null,
            modelId = null,
            ...downloadOptions 
        } = options;
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                const result = await this.downloadFile(url, destination, { 
                    ...downloadOptions, 
                    modelId 
                });
                
                if (expectedChecksum) {
                    const isValid = await this.verifyChecksum(destination, expectedChecksum);
                    if (!isValid) {
                        fs.unlinkSync(destination);
                        throw new Error('Checksum verification failed');
                    }
                    console.log(`[${this.serviceName}] Checksum verified successfully`);
                }
                
                return result;
            } catch (error) {
                if (attempt === maxRetries) {
                    throw error;
                }
                
                console.log(`Download attempt ${attempt} failed, retrying in ${retryDelay}ms...`);
                await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
            }
        }
    }

    async verifyChecksum(filePath, expectedChecksum) {
        return new Promise((resolve, reject) => {
            const hash = crypto.createHash('sha256');
            const stream = fs.createReadStream(filePath);
            
            stream.on('data', (data) => hash.update(data));
            stream.on('end', () => {
                const fileChecksum = hash.digest('hex');
                console.log(`[${this.serviceName}] File checksum: ${fileChecksum}`);
                console.log(`[${this.serviceName}] Expected checksum: ${expectedChecksum}`);
                resolve(fileChecksum === expectedChecksum);
            });
            stream.on('error', reject);
        });
    }

    async autoInstall(onProgress) {
        const platform = this.getPlatform();
        console.log(`[${this.serviceName}] Starting auto-installation for ${platform}`);
        
        try {
            switch(platform) {
                case 'darwin':
                    return await this.installMacOS(onProgress);
                case 'win32':
                    return await this.installWindows(onProgress);
                case 'linux':
                    return await this.installLinux();
                default:
                    throw new Error(`Unsupported platform: ${platform}`);
            }
        } catch (error) {
            console.error(`[${this.serviceName}] Auto-installation failed:`, error);
            throw error;
        }
    }

    async shutdown(force = false) {
        console.log(`[${this.serviceName}] Starting ${force ? 'forced' : 'graceful'} shutdown...`);
        
        const isRunning = await this.isServiceRunning();
        if (!isRunning) {
            console.log(`[${this.serviceName}] Service not running, nothing to shutdown`);
            return true;
        }

        const platform = this.getPlatform();
        
        try {
            switch(platform) {
                case 'darwin':
                    return await this.shutdownMacOS(force);
                case 'win32':
                    return await this.shutdownWindows(force);
                case 'linux':
                    return await this.shutdownLinux(force);
                default:
                    console.warn(`[${this.serviceName}] Unsupported platform for shutdown: ${platform}`);
                    return false;
            }
        } catch (error) {
            console.error(`[${this.serviceName}] Error during shutdown:`, error);
            return false;
        }
    }

    async initialize() {
        if (this.installState.isInitialized) return;

        try {
            const homeDir = os.homedir();
            const whisperDir = path.join(homeDir, '.glass', 'whisper');
            
            this.modelsDir = path.join(whisperDir, 'models');
            this.tempDir = path.join(whisperDir, 'temp');
            
            // Windows에서는 .exe 확장자 필요
            const platform = this.getPlatform();
            const whisperExecutable = platform === 'win32' ? 'whisper-whisper.exe' : 'whisper';
            this.whisperPath = path.join(whisperDir, 'bin', whisperExecutable);

            await this.ensureDirectories();
            await this.ensureWhisperBinary();
            
            this.installState.isInitialized = true;
            console.log('[WhisperService] Initialized successfully');
        } catch (error) {
            console.error('[WhisperService] Initialization failed:', error);
            // Emit error event - LocalAIManager가 처리
            this.emit('error', {
                errorType: 'initialization-failed',
                error: error.message
            });
            throw error;
        }
    }

    async ensureDirectories() {
        await fsPromises.mkdir(this.modelsDir, { recursive: true });
        await fsPromises.mkdir(this.tempDir, { recursive: true });
        await fsPromises.mkdir(path.dirname(this.whisperPath), { recursive: true });
    }

    //  local stt session
    async getSession(config) {
        // check available session
        const availableSession = this.sessionPool.find(s => !s.inUse);
        if (availableSession) {
            availableSession.inUse = true;
            await availableSession.reconfigure(config);
            return availableSession;
        }

        // create new session
        if (this.activeSessions.size >= this.maxSessions) {
            throw new Error('Maximum session limit reached');
        }

        const session = new WhisperSession(config, this);
        await session.initialize();
        this.activeSessions.set(session.id, session);
        
        return session;
    }

    async releaseSession(sessionId) {
        const session = this.activeSessions.get(sessionId);
        if (session) {
            await session.cleanup();
            session.inUse = false;
            
            // add to session pool
            if (this.sessionPool.length < 2) {
                this.sessionPool.push(session);
            } else {
                // remove session
                await session.destroy();
                this.activeSessions.delete(sessionId);
            }
        }
    }

    //cleanup
    async cleanup() {
        // cleanup all sessions
        for (const session of this.activeSessions.values()) {
            await session.destroy();
        }
        
        this.activeSessions.clear();
        this.sessionPool = [];
    }

    bundledDirectory() {
        if (process.platform !== 'darwin' || !process.resourcesPath) return null;
        const directory = path.join(process.resourcesPath, 'whisper');
        return fs.existsSync(directory) ? directory : null;
    }

    hasBundledWeights() {
        // Older packages included both files. The universal DMG only ships the CLI.
        const bundle = this.bundledDirectory();
        return !!bundle && fs.existsSync(path.join(bundle, 'models'));
    }

    modelFile(id) {
        if (this.hasBundledWeights() && (id === defaultWhisperModel || id === 'ggml-silero-v6.2.0')) {
            const bundle = this.bundledDirectory();
            return path.join(bundle, 'models', id + '.bin');
        }
        const directory = this.modelsDir || path.join(os.homedir(), '.glass', 'whisper', 'models');
        return path.join(directory, id + '.bin');
    }

    async findWhisperBinary() {
        const bundle = this.bundledDirectory();
        if (bundle) {
            const cli = path.join(bundle, 'bin', 'whisper-cli');
            await fsPromises.access(cli, fs.constants.X_OK);
            return cli;
        }
        const cli = await this.checkCommand('whisper-cli') || await this.checkCommand('whisper');
        if (cli) return cli;
        const binary = this.whisperPath || path.join(os.homedir(), '.glass', 'whisper', 'bin',
            this.getPlatform() === 'win32' ? 'whisper-whisper.exe' : 'whisper');
        try {
            await fsPromises.access(binary, fs.constants.X_OK);
            return binary;
        } catch {
            return null;
        }
    }

    async ensureWhisperBinary() {
        const binary = await this.findWhisperBinary();
        if (binary) {
            this.whisperPath = binary;
            return;
        }

        const platform = this.getPlatform();
        if (platform === 'darwin') {
            console.log('[WhisperService] Whisper not found, trying Homebrew installation...');
            try {
                await this.installViaHomebrew();
                // verify installation
                const verified = await this.verifyInstallation();
                if (!verified.success) {
                    throw new Error(verified.error);
                }
                return;
            } catch (error) {
                console.log('[WhisperService] Homebrew installation failed:', error.message);
            }
        }

        await this.autoInstall();
        
        // verify installation
        const verified = await this.verifyInstallation();
        if (!verified.success) {
            throw new Error(`Whisper installation verification failed: ${verified.error}`);
        }
    }

    async installViaHomebrew() {
        const brewPath = await this.checkCommand('brew');
        if (!brewPath) {
            throw new Error('Homebrew not found. Please install Homebrew first.');
        }

        console.log('[WhisperService] Installing whisper-cpp via Homebrew...');
        await spawnAsync(brewPath, ['install', 'whisper.cpp']);
        
        const whisperCliPath = await this.checkCommand('whisper-cli');
        if (whisperCliPath) {
            this.whisperPath = whisperCliPath;
            console.log(`[WhisperService] Whisper-cli installed via Homebrew at: ${this.whisperPath}`);
        } else {
            const whisperPath = await this.checkCommand('whisper');
            if (whisperPath) {
                this.whisperPath = whisperPath;
                console.log(`[WhisperService] Whisper installed via Homebrew at: ${this.whisperPath}`);
            }
        }
    }


    async ensureModelAvailable(modelId) {
        if (!this.installState.isInitialized) {
            console.log('[WhisperService] Service not initialized, initializing now...');
            await this.initialize();
        }

        const modelInfo = this.availableModels[modelId];
        if (!modelInfo) {
            throw new Error(`Unknown model: ${modelId}. Available models: ${Object.keys(this.availableModels).join(', ')}`);
        }

        await this.ensureAsset(modelId, modelInfo);
        await this.ensureAsset('ggml-silero-v6.2.0', DOWNLOAD_CHECKSUMS.whisper.models['ggml-silero-v6.2.0']);
    }

    downloadModel(modelId) {
        return this.ensureModelAvailable(modelId);
    }

    async ensureAsset(id, info) {
        const destination = await this.getModelPath(id);
        if (!this.pendingDownloads.has(id)) {
            const install = async () => {
                try {
                    await fsPromises.access(destination, fs.constants.R_OK);
                    if (id !== 'ggml-silero-v6.2.0' && id !== defaultWhisperModel) return;
                    const stat = await fsPromises.stat(destination);
                    const checksum = DOWNLOAD_CHECKSUMS.whisper.models[id].sha256;
                    const fingerprint = [stat.ino, stat.size, stat.ctimeMs, checksum].join(':');
                    if (this.verifiedAssets.get(destination) === fingerprint) return;
                    if (await this.verifyChecksum(destination, checksum)) {
                        this.verifiedAssets.set(destination, fingerprint);
                        return;
                    }
                } catch (error) {
                    if (error.code !== 'ENOENT') throw error;
                }
                if (this.hasBundledWeights() && (id === 'ggml-silero-v6.2.0' || id === defaultWhisperModel)) {
                    throw new Error('The bundled Whisper speech files are damaged. Reinstall Glass from the official release.');
                }
                const temporary = destination + '.' + crypto.randomUUID() + '.part';
                try {
                    await this.downloadWithRetry(info.url, temporary, {
                        modelId: id,
                        expectedChecksum: DOWNLOAD_CHECKSUMS.whisper.models[id]?.sha256,
                        onProgress: progress => this.emit('install-progress', { model: id, progress })
                    });
                    await fsPromises.rename(temporary, destination);
                    this.emit('model-download-complete', { modelId: id });
                } finally {
                    await fsPromises.rm(temporary, { force: true });
                }
            };
            this.pendingDownloads.set(id, install().finally(() => this.pendingDownloads.delete(id)));
        }
        await this.pendingDownloads.get(id);
    }

    async handleDownloadModel(modelId) {
        try {
            console.log(`[WhisperService] Handling download for model: ${modelId}`);

            if (!this.installState.isInitialized) {
                await this.initialize();
            }

            await this.ensureModelAvailable(modelId);
            
            return { success: true };
        } catch (error) {
            console.error(`[WhisperService] Failed to handle download for model ${modelId}:`, error);
            return { success: false, error: error.message };
        }
    }

    async handleGetInstalledModels() {
        try {
            const models = await this.getInstalledModels();
            return { success: true, models };
        } catch (error) {
            console.error('[WhisperService] Failed to get installed models:', error);
            return { success: false, error: error.message };
        }
    }

    async getModelPath(modelId) {
        if (!this.installState.isInitialized || !this.modelsDir) {
            throw new Error('WhisperService is not initialized. Call initialize() first.');
        }
        return this.modelFile(modelId);
    }

    async getWhisperPath() {
        return this.whisperPath;
    }

    async saveAudioToTemp(audioBuffer, sessionId = '') {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substr(2, 6);
        const sessionPrefix = sessionId ? `${sessionId}_` : '';
        const tempFile = path.join(this.tempDir, `audio_${sessionPrefix}${timestamp}_${random}.wav`);
        
        const wavHeader = this.createWavHeader(audioBuffer.length);
        const wavBuffer = Buffer.concat([wavHeader, audioBuffer]);
        
        await fsPromises.writeFile(tempFile, wavBuffer);
        return tempFile;
    }

    createWavHeader(dataSize) {
        const header = Buffer.alloc(44);
        const sampleRate = 24000;
        const numChannels = 1;
        const bitsPerSample = 16;
        
        header.write('RIFF', 0);
        header.writeUInt32LE(36 + dataSize, 4);
        header.write('WAVE', 8);
        header.write('fmt ', 12);
        header.writeUInt32LE(16, 16);
        header.writeUInt16LE(1, 20);
        header.writeUInt16LE(numChannels, 22);
        header.writeUInt32LE(sampleRate, 24);
        header.writeUInt32LE(sampleRate * numChannels * bitsPerSample / 8, 28);
        header.writeUInt16LE(numChannels * bitsPerSample / 8, 32);
        header.writeUInt16LE(bitsPerSample, 34);
        header.write('data', 36);
        header.writeUInt32LE(dataSize, 40);
        
        return header;
    }

    async cleanupTempFile(filePath) {
        if (!filePath || typeof filePath !== 'string') {
            console.warn('[WhisperService] Invalid file path for cleanup:', filePath);
            return;
        }

        const filesToCleanup = [
            filePath,
            filePath.replace('.wav', '.txt'),
            filePath.replace('.wav', '.json')
        ];

        for (const file of filesToCleanup) {
            try {
                // Check if file exists before attempting to delete
                await fsPromises.access(file, fs.constants.F_OK);
                await fsPromises.unlink(file);
                console.log(`[WhisperService] Cleaned up: ${file}`);
            } catch (error) {
                // File doesn't exist or already deleted - this is normal
                if (error.code !== 'ENOENT') {
                    console.warn(`[WhisperService] Failed to cleanup ${file}:`, error.message);
                }
            }
        }
    }

    async getInstalledModels() {
        // A periodic inventory must never install the CLI on a TinyASR-only Mac.
        const models = [];
        for (const [modelId, modelInfo] of Object.entries(this.availableModels)) {
            try {
                const modelPath = this.modelFile(modelId);
                await fsPromises.access(modelPath, fs.constants.R_OK);
                models.push({
                    id: modelId,
                    name: modelInfo.name,
                    size: modelInfo.size,
                    installed: true
                });
            } catch (error) {
                models.push({
                    id: modelId,
                    name: modelInfo.name,
                    size: modelInfo.size,
                    installed: false
                });
            }
        }
        return models;
    }

    async isServiceRunning() {
        return this.installState.isInitialized;
    }

    async startService() {
        if (!this.installState.isInitialized) {
            await this.initialize();
        }
        return true;
    }

    async stopService() {
        return true;
    }

    async isInstalled() {
        try {
            return !!await this.findWhisperBinary();
        } catch (error) {
            return false;
        }
    }

    async installMacOS() {
        throw new Error('Binary installation not available for macOS. Please install Homebrew and run: brew install whisper.cpp');
    }

    async installWindows() {
        console.log('[WhisperService] Installing Whisper on Windows...');
        const version = 'v1.7.6';
        const binaryUrl = `https://github.com/ggml-org/whisper.cpp/releases/download/${version}/whisper-bin-x64.zip`;
        const tempFile = path.join(this.tempDir, 'whisper-binary.zip');
        
        try {
            console.log('[WhisperService] Step 1: Downloading Whisper binary...');
            await this.downloadWithRetry(binaryUrl, tempFile);
            
            console.log('[WhisperService] Step 2: Extracting archive...');
            const extractDir = path.join(this.tempDir, 'extracted');
            
            // 임시 압축 해제 디렉토리 생성
            await fsPromises.mkdir(extractDir, { recursive: true });
            
            // PowerShell 명령에서 경로를 올바르게 인용
            const expandCommand = `Expand-Archive -Path "${tempFile}" -DestinationPath "${extractDir}" -Force`;
            await spawnAsync('powershell', ['-command', expandCommand]);
            
            console.log('[WhisperService] Step 3: Finding and moving whisper executable...');
            
            // 압축 해제된 디렉토리에서 whisper.exe 파일 찾기
            const whisperExecutables = await this.findWhisperExecutables(extractDir);
            
            if (whisperExecutables.length === 0) {
                throw new Error('whisper.exe not found in extracted files');
            }
            
            // 첫 번째로 찾은 whisper.exe를 목표 위치로 복사
            const sourceExecutable = whisperExecutables[0];
            const targetDir = path.dirname(this.whisperPath);
            await fsPromises.mkdir(targetDir, { recursive: true });
            await fsPromises.copyFile(sourceExecutable, this.whisperPath);
            
            console.log('[WhisperService] Step 4: Verifying installation...');
            
            // 설치 검증
            await fsPromises.access(this.whisperPath, fs.constants.F_OK);
            
            // whisper.exe 실행 테스트
            try {
                await spawnAsync(this.whisperPath, ['--help']);
                console.log('[WhisperService] Whisper executable verified successfully');
            } catch (testError) {
                console.warn('[WhisperService] Whisper executable test failed, but file exists:', testError.message);
            }
            
            console.log('[WhisperService] Step 5: Cleanup...');
            
            // 임시 파일 정리
            await fsPromises.unlink(tempFile).catch(() => {});
            await this.removeDirectory(extractDir).catch(() => {});
            
            console.log('[WhisperService] Whisper installed successfully on Windows');
            return true;
            
        } catch (error) {
            console.error('[WhisperService] Windows installation failed:', error);
            
            // 실패 시 임시 파일 정리
            await fsPromises.unlink(tempFile).catch(() => {});
            await this.removeDirectory(path.join(this.tempDir, 'extracted')).catch(() => {});
            
            throw new Error(`Failed to install Whisper on Windows: ${error.message}`);
        }
    }
    
    // 압축 해제된 디렉토리에서 whisper.exe 파일들을 재귀적으로 찾기
    async findWhisperExecutables(dir) {
        const executables = [];
        
        try {
            const items = await fsPromises.readdir(dir, { withFileTypes: true });
            
            for (const item of items) {
                const fullPath = path.join(dir, item.name);
                
                if (item.isDirectory()) {
                    const subExecutables = await this.findWhisperExecutables(fullPath);
                    executables.push(...subExecutables);
                } else if (item.isFile() && (item.name === 'whisper-whisper.exe' || item.name === 'whisper.exe' || item.name === 'main.exe')) {
                    executables.push(fullPath);
                }
            }
        } catch (error) {
            console.warn('[WhisperService] Error reading directory:', dir, error.message);
        }
        
        return executables;
    }
    
    // 디렉토리 재귀적 삭제
    async removeDirectory(dir) {
        try {
            const items = await fsPromises.readdir(dir, { withFileTypes: true });
            
            for (const item of items) {
                const fullPath = path.join(dir, item.name);
                
                if (item.isDirectory()) {
                    await this.removeDirectory(fullPath);
                } else {
                    await fsPromises.unlink(fullPath);
                }
            }
            
            await fsPromises.rmdir(dir);
        } catch (error) {
            console.warn('[WhisperService] Error removing directory:', dir, error.message);
        }
    }

    async installLinux() {
        console.log('[WhisperService] Installing Whisper on Linux...');
        const version = 'v1.7.6';
        const binaryUrl = `https://github.com/ggml-org/whisper.cpp/releases/download/${version}/whisper-cpp-${version}-linux-x64.tar.gz`;
        const tempFile = path.join(this.tempDir, 'whisper-binary.tar.gz');
        
        try {
            await this.downloadWithRetry(binaryUrl, tempFile);
            const extractDir = path.dirname(this.whisperPath);
            await spawnAsync('tar', ['-xzf', tempFile, '-C', extractDir, '--strip-components=1']);
            await spawnAsync('chmod', ['+x', this.whisperPath]);
            await fsPromises.unlink(tempFile);
            console.log('[WhisperService] Whisper installed successfully on Linux');
            return true;
        } catch (error) {
            console.error('[WhisperService] Linux installation failed:', error);
            throw new Error(`Failed to install Whisper on Linux: ${error.message}`);
        }
    }

    async shutdownMacOS(force) {
        return true;
    }

    async shutdownWindows(force) {
        return true;
    }

    async shutdownLinux(force) {
        return true;
    }
}

// WhisperSession class
class WhisperSession {
    constructor(config, service) {
        this.id = `session_${Date.now()}_${Math.random()}`;
        this.config = config;
        this.service = service;
        this.process = null;
        this.inUse = true;
        this.audioBuffer = Buffer.alloc(0);
    }

    async initialize() {
        await this.service.ensureModelAvailable(this.config.model);
        this.startProcessingLoop();
    }

    async reconfigure(config) {
        this.config = config;
        await this.service.ensureModelAvailable(this.config.model);
    }

    startProcessingLoop() {
        // TODO: 실제 처리 루프 구현
    }

    async cleanup() {
        // 임시 파일 정리
        await this.cleanupTempFiles();
    }

    async cleanupTempFiles() {
        // TODO: 임시 파일 정리 구현
    }

    async destroy() {
        if (this.process) {
            this.process.kill();
        }
        // 임시 파일 정리
        await this.cleanupTempFiles();
    }
}

// verify installation
WhisperService.prototype.verifyInstallation = async function() {
    try {
        console.log('[WhisperService] Verifying installation...');
        
        // 1. check binary
        if (!this.whisperPath) {
            return { success: false, error: 'Whisper binary path not set' };
        }
        
        try {
            await fsPromises.access(this.whisperPath, fs.constants.X_OK);
        } catch (error) {
            return { success: false, error: 'Whisper binary not executable' };
        }
        
        // 2. check version
        try {
            const { stdout, stderr } = await spawnAsync(this.whisperPath, ['--help']);
            if (!(stdout + stderr).toLowerCase().includes('whisper')) {
                return { success: false, error: 'Invalid whisper binary' };
            }
        } catch (error) {
            return { success: false, error: 'Whisper binary not responding' };
        }
        
        // 3. check directories
        try {
            await fsPromises.access(this.modelsDir, fs.constants.W_OK);
            await fsPromises.access(this.tempDir, fs.constants.W_OK);
        } catch (error) {
            return { success: false, error: 'Required directories not accessible' };
        }
        
        console.log('[WhisperService] Installation verified successfully');
        return { success: true };
        
    } catch (error) {
        console.error('[WhisperService] Verification failed:', error);
        return { success: false, error: error.message };
    }
};

// Export singleton instance
const whisperService = new WhisperService();
module.exports = whisperService;