/**
 * 密钥管理器
 * 封装 VS Code SecretStorage API，提供安全的密钥存储和读取功能
 */

import * as vscode from 'vscode';
import { SecretEntry, SECRET_CONFIG_KEY, SECRET_STORAGE_PREFIX } from '../models/Secret';

/**
 * SecretManager 类
 * 负责管理所有敏感信息的加密存储
 */
export class SecretManager {
    /**
     * 构造函数
     * @param secrets VS Code SecretStorage 实例
     * @param context 扩展上下文（用于访问 globalState）
     */
    constructor(
        private secrets: vscode.SecretStorage,
        private context: vscode.ExtensionContext
    ) {}

    /**
     * 存储密钥
     * @param id 密钥唯一标识符
     * @param value 密钥值（将加密存储）
     * @param metadata 密钥元数据
     */
    async set(id: string, value: string, metadata: Omit<SecretEntry, 'id'>): Promise<void> {
        try {
            // 1. 存储密钥值到 SecretStorage（加密）
            const storageKey = this.getStorageKey(id);
            await this.secrets.store(storageKey, value);

            // 2. 存储元数据到 globalState
            const entry: SecretEntry = {
                id,
                ...metadata,
                usageCount: 0
            };
            
            const entries = await this.list();
            const existingIndex = entries.findIndex(e => e.id === id);
            
            if (existingIndex >= 0) {
                // 更新现有条目
                entries[existingIndex] = entry;
            } else {
                // 添加新条目
                entries.push(entry);
            }
            
            await this.context.globalState.update(SECRET_CONFIG_KEY, entries);
            
            console.log(`[SecretManager] Stored secret: ${metadata.name} (ID: ${id})`);
        } catch (error) {
            console.error('[SecretManager] Failed to store secret:', error);
            throw new Error(`Failed to store secret: ${error}`);
        }
    }

    /**
     * 读取密钥
     * @param id 密钥唯一标识符
     * @returns 密钥值（解密后），如果不存在返回 undefined
     */
    async get(id: string): Promise<string | undefined> {
        try {
            const storageKey = this.getStorageKey(id);
            const value = await this.secrets.get(storageKey);
            
            if (value) {
                // 更新最后使用时间和使用次数
                await this.updateUsageStats(id);
            }
            
            return value;
        } catch (error) {
            console.error('[SecretManager] Failed to get secret:', error);
            return undefined;
        }
    }

    /**
     * 删除密钥
     * @param id 密钥唯一标识符
     */
    async delete(id: string): Promise<void> {
        try {
            // 1. 删除密钥值
            const storageKey = this.getStorageKey(id);
            await this.secrets.delete(storageKey);

            // 2. 删除元数据
            const entries = await this.list();
            const filtered = entries.filter(e => e.id !== id);
            await this.context.globalState.update(SECRET_CONFIG_KEY, filtered);
            
            console.log(`[SecretManager] Deleted secret (ID: ${id})`);
        } catch (error) {
            console.error('[SecretManager] Failed to delete secret:', error);
            throw new Error(`Failed to delete secret: ${error}`);
        }
    }

    /**
     * 列出所有密钥元数据（不含密钥值）
     * @returns 密钥元数据列表
     */
    async list(): Promise<SecretEntry[]> {
        try {
            const entries = this.context.globalState.get<SecretEntry[]>(SECRET_CONFIG_KEY, []);
            return entries;
        } catch (error) {
            console.error('[SecretManager] Failed to list secrets:', error);
            return [];
        }
    }

    /**
     * 检查密钥是否存在
     * @param id 密钥唯一标识符
     * @returns 是否存在
     */
    async exists(id: string): Promise<boolean> {
        const entries = await this.list();
        return entries.some(e => e.id === id);
    }

    /**
     * 根据名称查找密钥
     * @param name 密钥名称
     * @returns 密钥元数据，如果不存在返回 undefined
     */
    async findByName(name: string): Promise<SecretEntry | undefined> {
        const entries = await this.list();
        return entries.find(e => e.name === name);
    }

    /**
     * 更新密钥元数据（不修改密钥值）
     * @param id 密钥唯一标识符
     * @param updates 要更新的字段
     */
    async updateMetadata(id: string, updates: Partial<Omit<SecretEntry, 'id'>>): Promise<void> {
        const entries = await this.list();
        const index = entries.findIndex(e => e.id === id);
        
        if (index >= 0) {
            entries[index] = { ...entries[index], ...updates };
            await this.context.globalState.update(SECRET_CONFIG_KEY, entries);
        }
    }

    /**
     * 更新使用统计信息
     * @param id 密钥唯一标识符
     * @private
     */
    private async updateUsageStats(id: string): Promise<void> {
        const entries = await this.list();
        const entry = entries.find(e => e.id === id);
        
        if (entry) {
            entry.lastUsed = Date.now();
            entry.usageCount = (entry.usageCount || 0) + 1;
            await this.context.globalState.update(SECRET_CONFIG_KEY, entries);
        }
    }

    /**
     * 获取 SecretStorage 存储键
     * @param id 密钥 ID
     * @returns 完整的存储键
     * @private
     */
    private getStorageKey(id: string): string {
        return `${SECRET_STORAGE_PREFIX}${id}`;
    }

    /**
     * 清空所有密钥（危险操作，仅用于测试或重置）
     */
    async clear(): Promise<void> {
        const entries = await this.list();
        
        for (const entry of entries) {
            await this.delete(entry.id);
        }
        
        console.log('[SecretManager] Cleared all secrets');
    }

    /**
     * 导出密钥元数据（不含密钥值，用于备份）
     * @returns JSON 字符串
     */
    async exportMetadata(): Promise<string> {
        const entries = await this.list();
        return JSON.stringify(entries, null, 2);
    }

    /**
     * 导入密钥元数据（不含密钥值）
     * @param json JSON 字符串
     */
    async importMetadata(json: string): Promise<void> {
        try {
            const entries = JSON.parse(json) as SecretEntry[];
            await this.context.globalState.update(SECRET_CONFIG_KEY, entries);
            console.log(`[SecretManager] Imported ${entries.length} secret metadata entries`);
        } catch (error) {
            console.error('[SecretManager] Failed to import metadata:', error);
            throw new Error(`Failed to import metadata: ${error}`);
        }
    }
}
