/**
 * TemplateService - 从远程仓库获取 Profile 模板
 * 
 * 支持:
 * - GitHub 仓库
 * - Gitee 仓库
 * - 本地缓存
 * - 离线回退到内置模板
 */

import * as vscode from 'vscode';
import * as https from 'https';
import * as http from 'http';
import { TerminalProfile, EnvVarItem, VarType } from '../models/Profile';

/**
 * 远程模板数据结构
 */
export interface RemoteTemplate {
    id: string;
    name: string;
    description: string;
    category?: string;
    icon?: string;
    tags?: string[];
    variables: Array<{
        key: string;
        value?: string;
        type?: 'literal' | 'secretRef';
        description?: string;
    }>;
}

export interface TemplateIndex {
    version: string;
    lastUpdated: string;
    templates: RemoteTemplate[];
}

/**
 * 远程环境变量字典结构
 */
export interface EnvVarDictionary {
    version: string;
    lastUpdated: string;
    categories: Array<{
        name: string;
        variables: Array<{
            key: string;
            description: string;
            example?: string;
            values?: string[];
            sensitive?: boolean;
            platforms?: string[];
        }>;
    }>;
}

export interface EnvVarEntry {
    key: string;
    description: string;
    example?: string;
    category: string;
    values?: string[];
    sensitive?: boolean;
    platforms?: string[];
}

/**
 * 模板源配置
 */
export interface TemplateSource {
    name: string;
    type: 'github' | 'gitee' | 'custom';
    url: string;
    enabled: boolean;
}

const DEFAULT_SOURCES: TemplateSource[] = [
    {
        name: 'GitHub (Official)',
        type: 'github',
        url: 'https://raw.githubusercontent.com/ZhiZeYi/terminal-context-template/main/templates/profile.json',
        enabled: true
    },
    {
        name: 'Gitee (China Mirror)',
        type: 'gitee', 
        url: 'https://gitee.com/ZhiZeYi/terminal-context-template/raw/main/templates/profile.json',
        enabled: true
    }
];

/**
 * 环境变量字典数据源
 */
const ENV_DICT_SOURCES = [
    'https://raw.githubusercontent.com/ZhiZeYi/terminal-context-template/main/templates/env.json',
    'https://gitee.com/ZhiZeYi/terminal-context-template/raw/main/templates/env.json'
];

/**
 * 内置模板（离线回退）
 */
const BUILTIN_TEMPLATES: RemoteTemplate[] = [
    {
        id: 'builtin-git',
        name: 'Git Development',
        description: 'Common Git configuration',
        category: 'Development',
        icon: 'git-branch',
        tags: ['git', 'vcs', 'development'],
        variables: [
            { key: 'GIT_AUTHOR_NAME', type: 'literal', description: 'Git author name' },
            { key: 'GIT_AUTHOR_EMAIL', type: 'literal', description: 'Git author email' },
            { key: 'GIT_COMMITTER_NAME', type: 'literal', description: 'Git committer name' },
            { key: 'GIT_COMMITTER_EMAIL', type: 'literal', description: 'Git committer email' },
            { key: 'GIT_EDITOR', value: 'code --wait', type: 'literal', description: 'Git editor command' }
        ]
    },
    {
        id: 'builtin-ai',
        name: 'AI Development',
        description: 'API keys for AI services',
        category: 'AI',
        icon: 'hubot',
        tags: ['ai', 'openai', 'llm'],
        variables: [
            { key: 'OPENAI_API_KEY', type: 'secretRef', description: 'OpenAI API key' },
            { key: 'ANTHROPIC_API_KEY', type: 'secretRef', description: 'Anthropic API key' },
            { key: 'GEMINI_API_KEY', type: 'secretRef', description: 'Google Gemini API key' },
            { key: 'AZURE_OPENAI_ENDPOINT', type: 'literal', description: 'Azure OpenAI endpoint' },
            { key: 'AZURE_OPENAI_API_KEY', type: 'secretRef', description: 'Azure OpenAI API key' }
        ]
    },
    {
        id: 'builtin-aws',
        name: 'AWS Cloud',
        description: 'AWS credentials and configuration',
        category: 'Cloud',
        icon: 'cloud',
        tags: ['aws', 'cloud', 'amazon'],
        variables: [
            { key: 'AWS_ACCESS_KEY_ID', type: 'secretRef', description: 'AWS access key ID' },
            { key: 'AWS_SECRET_ACCESS_KEY', type: 'secretRef', description: 'AWS secret access key' },
            { key: 'AWS_DEFAULT_REGION', value: 'us-east-1', type: 'literal', description: 'Default AWS region' },
            { key: 'AWS_PROFILE', value: 'default', type: 'literal', description: 'AWS profile name' }
        ]
    },
    {
        id: 'builtin-node',
        name: 'Node.js Development',
        description: 'Node.js environment configuration',
        category: 'Development',
        icon: 'symbol-method',
        tags: ['nodejs', 'npm', 'javascript'],
        variables: [
            { key: 'NODE_ENV', value: 'development', type: 'literal', description: 'Node environment' },
            { key: 'NODE_OPTIONS', value: '--max-old-space-size=4096', type: 'literal', description: 'Node runtime options' },
            { key: 'NPM_TOKEN', type: 'secretRef', description: 'NPM authentication token' },
            { key: 'NPM_CONFIG_REGISTRY', value: 'https://registry.npmjs.org/', type: 'literal', description: 'NPM registry URL' }
        ]
    },
    {
        id: 'builtin-python',
        name: 'Python Development',
        description: 'Python environment configuration',
        category: 'Development',
        icon: 'symbol-namespace',
        tags: ['python', 'pip'],
        variables: [
            { key: 'PYTHONPATH', type: 'literal', description: 'Python module search path' },
            { key: 'PYTHONDONTWRITEBYTECODE', value: '1', type: 'literal', description: 'Disable .pyc files' },
            { key: 'PYTHONUNBUFFERED', value: '1', type: 'literal', description: 'Unbuffered stdout/stderr' },
            { key: 'PIP_INDEX_URL', value: 'https://pypi.org/simple', type: 'literal', description: 'PyPI index URL' }
        ]
    },
    {
        id: 'builtin-docker',
        name: 'Docker & Container',
        description: 'Docker and container configuration',
        category: 'DevOps',
        icon: 'package',
        tags: ['docker', 'container'],
        variables: [
            { key: 'DOCKER_HOST', type: 'literal', description: 'Docker daemon socket' },
            { key: 'DOCKER_BUILDKIT', value: '1', type: 'literal', description: 'Enable BuildKit' },
            { key: 'COMPOSE_DOCKER_CLI_BUILD', value: '1', type: 'literal', description: 'Use Docker CLI for builds' },
            { key: 'DOCKER_USERNAME', type: 'literal', description: 'Docker Hub username' },
            { key: 'DOCKER_PASSWORD', type: 'secretRef', description: 'Docker Hub password' }
        ]
    },
    {
        id: 'builtin-proxy',
        name: 'Network Proxy',
        description: 'HTTP/HTTPS proxy configuration',
        category: 'Network',
        icon: 'globe',
        tags: ['proxy', 'network'],
        variables: [
            { key: 'HTTP_PROXY', type: 'literal', description: 'HTTP proxy URL' },
            { key: 'HTTPS_PROXY', type: 'literal', description: 'HTTPS proxy URL' },
            { key: 'NO_PROXY', value: 'localhost,127.0.0.1', type: 'literal', description: 'Proxy bypass list' },
            { key: 'ALL_PROXY', type: 'literal', description: 'Universal proxy URL' }
        ]
    },
    {
        id: 'builtin-database',
        name: 'Database Connection',
        description: 'Database connection configuration',
        category: 'Database',
        icon: 'database',
        tags: ['database', 'sql'],
        variables: [
            { key: 'DATABASE_URL', type: 'secretRef', description: 'Database connection string' },
            { key: 'DB_HOST', value: 'localhost', type: 'literal', description: 'Database host' },
            { key: 'DB_PORT', value: '5432', type: 'literal', description: 'Database port' },
            { key: 'DB_NAME', type: 'literal', description: 'Database name' },
            { key: 'DB_USER', type: 'literal', description: 'Database username' },
            { key: 'DB_PASSWORD', type: 'secretRef', description: 'Database password' }
        ]
    }
];

export class TemplateService {
    private cache: Map<string, { data: RemoteTemplate[]; timestamp: number }> = new Map();
    private envDictCache: { data: EnvVarEntry[]; timestamp: number } | null = null;
    private readonly CACHE_TTL = 1000 * 60 * 60; // 1 hour
    private sources: TemplateSource[] = [];
    private envDictSources: string[] = [];

    constructor(private context: vscode.ExtensionContext) {
        this.loadSources();
    }

    /**
     * 加载模板源配置
     */
    private loadSources(): void {
        const config = vscode.workspace.getConfiguration('tcm');
        const customSources = config.get<TemplateSource[]>('templateSources') || [];
        const preferGitee = config.get<boolean>('preferGitee') || false;
        
        // 根据 preferGitee 调整默认源顺序
        let defaultSources = [...DEFAULT_SOURCES];
        if (preferGitee) {
            // Gitee 优先
            defaultSources = defaultSources.sort((a, b) => {
                if (a.type === 'gitee' && b.type !== 'gitee') return -1;
                if (a.type !== 'gitee' && b.type === 'gitee') return 1;
                return 0;
            });
        }
        
        // 自定义源优先
        this.sources = [...customSources.filter(s => s.enabled !== false), ...defaultSources];
        
        // 加载环境变量字典源
        const customEnvSources = config.get<string[]>('envDictionarySources') || [];
        let defaultEnvSources = [...ENV_DICT_SOURCES];
        if (preferGitee) {
            defaultEnvSources = defaultEnvSources.reverse();
        }
        this.envDictSources = [...customEnvSources, ...defaultEnvSources];
    }

    /**
     * 获取所有模板（优先从远程获取，失败则使用缓存或内置）
     */
    async getTemplates(): Promise<TerminalProfile[]> {
        try {
            const remoteTemplates = await this.fetchRemoteTemplates();
            return this.convertToProfiles(remoteTemplates);
        } catch (error) {
            console.warn('[TemplateService] Failed to fetch remote templates, using builtin:', error);
            return this.convertToProfiles(BUILTIN_TEMPLATES);
        }
    }

    /**
     * 从启用的源获取远程模板
     */
    private async fetchRemoteTemplates(): Promise<RemoteTemplate[]> {
        const enabledSources = this.sources.filter(s => s.enabled);
        
        for (const source of enabledSources) {
            // 检查缓存
            const cached = this.cache.get(source.url);
            if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
                return cached.data;
            }

            try {
                const data = await this.fetchUrl(source.url);
                const index: TemplateIndex = JSON.parse(data);
                
                // 更新缓存
                this.cache.set(source.url, {
                    data: index.templates,
                    timestamp: Date.now()
                });
                
                // 持久化缓存
                await this.persistCache(source.url, index.templates);
                
                return index.templates;
            } catch (error) {
                console.warn(`[TemplateService] Failed to fetch from ${source.name}:`, error);
                continue;
            }
        }

        // 尝试从持久化缓存加载
        const persistedCache = await this.loadPersistedCache();
        if (persistedCache && persistedCache.length > 0) {
            return persistedCache;
        }

        // 回退到内置模板
        return BUILTIN_TEMPLATES;
    }

    /**
     * HTTP(S) GET 请求
     */
    private fetchUrl(url: string): Promise<string> {
        return new Promise((resolve, reject) => {
            const client = url.startsWith('https') ? https : http;
            
            const request = client.get(url, { 
                timeout: 10000,
                headers: {
                    'User-Agent': 'VSCode-TCM-Extension'
                }
            }, (response) => {
                if (response.statusCode === 301 || response.statusCode === 302) {
                    // 处理重定向
                    const redirectUrl = response.headers.location;
                    if (redirectUrl) {
                        this.fetchUrl(redirectUrl).then(resolve).catch(reject);
                        return;
                    }
                }

                if (response.statusCode !== 200) {
                    reject(new Error(`HTTP ${response.statusCode}`));
                    return;
                }

                let data = '';
                response.on('data', chunk => data += chunk);
                response.on('end', () => resolve(data));
                response.on('error', reject);
            });

            request.on('error', reject);
            request.on('timeout', () => {
                request.destroy();
                reject(new Error('Request timeout'));
            });
        });
    }

    /**
     * 持久化缓存到扩展存储
     */
    private async persistCache(sourceUrl: string, templates: RemoteTemplate[]): Promise<void> {
        try {
            await this.context.globalState.update('tcm.templateCache', {
                url: sourceUrl,
                templates,
                timestamp: Date.now()
            });
        } catch (error) {
            console.warn('[TemplateService] Failed to persist cache:', error);
        }
    }

    /**
     * 加载持久化的缓存
     */
    private async loadPersistedCache(): Promise<RemoteTemplate[] | null> {
        try {
            const cached = this.context.globalState.get<{
                templates: RemoteTemplate[];
                timestamp: number;
            }>('tcm.templateCache');
            
            if (cached && cached.templates) {
                return cached.templates;
            }
        } catch (error) {
            console.warn('[TemplateService] Failed to load persisted cache:', error);
        }
        return null;
    }

    /**
     * 转换远程模板为 TerminalProfile 格式
     */
    private convertToProfiles(templates: RemoteTemplate[]): TerminalProfile[] {
        return templates.map(t => ({
            id: `template-${t.id}`,
            name: t.name,
            description: t.description,
            scope: 'global' as const,
            category: t.category,
            tags: t.tags,
            icon: t.icon,
            variables: t.variables.map(v => ({
                key: v.key,
                value: v.value || '',
                type: (v.type || 'literal') as VarType,
                mode: 'override' as const,  // 模板变量默认使用覆盖模式
                isActive: true,
                description: v.description
            })),
            timestamp: Date.now()
        }));
    }

    /**
     * 刷新模板（清除缓存）
     */
    async refreshTemplates(): Promise<TerminalProfile[]> {
        this.cache.clear();
        await this.context.globalState.update('tcm.templateCache', undefined);
        return this.getTemplates();
    }

    /**
     * 获取所有可用的模板源
     */
    getSources(): Array<{ id: string; name: string; type: string; url: string; enabled: boolean }> {
        return [
            { id: 'builtin', name: 'Built-in Templates', type: 'builtin', url: '', enabled: true },
            ...this.sources.map((s, i) => ({
                id: `source-${i}`,
                name: s.name,
                type: s.type,
                url: s.url,
                enabled: s.enabled
            }))
        ];
    }

    /**
     * 从指定源获取模板
     */
    async getTemplatesFromSource(sourceId: string): Promise<TerminalProfile[]> {
        if (sourceId === 'builtin') {
            return this.convertToProfiles(BUILTIN_TEMPLATES);
        }

        const sourceIndex = parseInt(sourceId.replace('source-', ''));
        const source = this.sources[sourceIndex];
        
        if (!source) {
            return this.convertToProfiles(BUILTIN_TEMPLATES);
        }

        try {
            const data = await this.fetchUrl(source.url);
            const index: TemplateIndex = JSON.parse(data);
            return this.convertToProfiles(index.templates);
        } catch (error) {
            console.warn(`[TemplateService] Failed to fetch from ${source.name}:`, error);
            vscode.window.showWarningMessage(`Failed to load from ${source.name}, using built-in templates`);
            return this.convertToProfiles(BUILTIN_TEMPLATES);
        }
    }

    /**
     * 获取模板分类列表
     */
    async getCategories(): Promise<string[]> {
        try {
            const templates = await this.fetchRemoteTemplates();
            const categories = new Set(templates.map(t => t.category || 'Other'));
            return Array.from(categories).sort();
        } catch {
            const categories = new Set(BUILTIN_TEMPLATES.map(t => t.category || 'Other'));
            return Array.from(categories).sort();
        }
    }

    /**
     * 按分类获取模板
     */
    async getTemplatesByCategory(category: string): Promise<TerminalProfile[]> {
        const all = await this.getTemplates();
        // 这里需要保存原始分类信息，暂时返回全部
        return all;
    }

    /**
     * 获取内置模板（离线使用）
     */
    getBuiltinTemplates(): TerminalProfile[] {
        return this.convertToProfiles(BUILTIN_TEMPLATES);
    }

    // ========== 环境变量字典功能 ==========

    /**
     * 获取环境变量字典（优先远程，失败回退内置）
     */
    async getEnvDictionary(): Promise<EnvVarEntry[]> {
        // 检查缓存
        if (this.envDictCache && Date.now() - this.envDictCache.timestamp < this.CACHE_TTL) {
            return this.envDictCache.data;
        }

        try {
            const entries = await this.fetchRemoteEnvDictionary();
            this.envDictCache = { data: entries, timestamp: Date.now() };
            await this.persistEnvDictCache(entries);
            return entries;
        } catch (error) {
            console.warn('[TemplateService] Failed to fetch env dictionary:', error);
            // 尝试加载持久化缓存
            const cached = await this.loadPersistedEnvDictCache();
            if (cached) {
                return cached;
            }
            return this.getBuiltinEnvDictionary();
        }
    }

    /**
     * 从远程获取环境变量字典
     */
    private async fetchRemoteEnvDictionary(): Promise<EnvVarEntry[]> {
        for (const url of this.envDictSources) {
            try {
                const data = await this.fetchUrl(url);
                const dict: EnvVarDictionary = JSON.parse(data);
                return this.convertDictionaryToEntries(dict);
            } catch (error) {
                console.warn(`[TemplateService] Failed to fetch env dict from ${url}:`, error);
                continue;
            }
        }
        throw new Error('All env dictionary sources failed');
    }

    /**
     * 转换字典格式为平面列表
     */
    private convertDictionaryToEntries(dict: EnvVarDictionary): EnvVarEntry[] {
        const entries: EnvVarEntry[] = [];
        for (const category of dict.categories) {
            for (const v of category.variables) {
                entries.push({
                    key: v.key,
                    description: v.description,
                    example: v.example,
                    category: category.name,
                    values: v.values,
                    sensitive: v.sensitive,
                    platforms: v.platforms
                });
            }
        }
        return entries;
    }

    /**
     * 持久化环境变量字典缓存
     */
    private async persistEnvDictCache(entries: EnvVarEntry[]): Promise<void> {
        try {
            await this.context.globalState.update('tcm.envDictCache', {
                entries,
                timestamp: Date.now()
            });
        } catch (error) {
            console.warn('[TemplateService] Failed to persist env dict cache:', error);
        }
    }

    /**
     * 加载持久化的环境变量字典缓存
     */
    private async loadPersistedEnvDictCache(): Promise<EnvVarEntry[] | null> {
        try {
            const cached = this.context.globalState.get<{
                entries: EnvVarEntry[];
                timestamp: number;
            }>('tcm.envDictCache');
            if (cached && cached.entries) {
                return cached.entries;
            }
        } catch (error) {
            console.warn('[TemplateService] Failed to load persisted env dict cache:', error);
        }
        return null;
    }

    /**
     * 内置环境变量字典（离线回退）
     */
    private getBuiltinEnvDictionary(): EnvVarEntry[] {
        return [
            // Proxy
            { key: 'HTTP_PROXY', description: 'HTTP proxy URL', example: 'http://127.0.0.1:7890', category: 'Proxy' },
            { key: 'HTTPS_PROXY', description: 'HTTPS proxy URL', example: 'http://127.0.0.1:7890', category: 'Proxy' },
            { key: 'NO_PROXY', description: 'Proxy bypass list', example: 'localhost,127.0.0.1', category: 'Proxy' },
            // Node.js
            { key: 'NODE_ENV', description: 'Node environment', example: 'development', category: 'Node.js', values: ['development', 'production', 'test'] },
            { key: 'NODE_OPTIONS', description: 'Node.js CLI options', example: '--max-old-space-size=4096', category: 'Node.js' },
            { key: 'NPM_TOKEN', description: 'NPM auth token', category: 'Node.js', sensitive: true },
            // Python
            { key: 'PYTHONPATH', description: 'Python module path', category: 'Python' },
            { key: 'PIP_INDEX_URL', description: 'PyPI index URL', example: 'https://pypi.org/simple', category: 'Python' },
            // Git
            { key: 'GIT_AUTHOR_NAME', description: 'Git author name', category: 'Git' },
            { key: 'GIT_AUTHOR_EMAIL', description: 'Git author email', category: 'Git' },
            // AWS
            { key: 'AWS_ACCESS_KEY_ID', description: 'AWS access key', category: 'AWS', sensitive: true },
            { key: 'AWS_SECRET_ACCESS_KEY', description: 'AWS secret key', category: 'AWS', sensitive: true },
            { key: 'AWS_DEFAULT_REGION', description: 'AWS region', example: 'us-east-1', category: 'AWS' },
            // Docker
            { key: 'DOCKER_HOST', description: 'Docker daemon', category: 'Docker' },
            { key: 'DOCKER_BUILDKIT', description: 'Enable BuildKit', example: '1', category: 'Docker' },
            // Database
            { key: 'DATABASE_URL', description: 'Database connection string', category: 'Database', sensitive: true },
            { key: 'DB_HOST', description: 'Database host', example: 'localhost', category: 'Database' },
            // AI
            { key: 'OPENAI_API_KEY', description: 'OpenAI API key', category: 'AI', sensitive: true },
            { key: 'ANTHROPIC_API_KEY', description: 'Anthropic API key', category: 'AI', sensitive: true }
        ];
    }

    /**
     * 搜索环境变量
     */
    async searchEnvVars(keyword: string): Promise<EnvVarEntry[]> {
        const entries = await this.getEnvDictionary();
        const lower = keyword.toLowerCase();
        return entries.filter(e =>
            e.key.toLowerCase().includes(lower) ||
            e.description.toLowerCase().includes(lower) ||
            e.category.toLowerCase().includes(lower)
        );
    }

    /**
     * 刷新环境变量字典
     */
    async refreshEnvDictionary(): Promise<EnvVarEntry[]> {
        this.envDictCache = null;
        await this.context.globalState.update('tcm.envDictCache', undefined);
        return this.getEnvDictionary();
    }
}
