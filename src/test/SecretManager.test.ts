/**
 * SecretManager 单元测试
 */

import * as assert from 'assert';
import * as vscode from 'vscode';
import { SecretManager } from '../services/SecretManager';
import { SecretEntry } from '../models/Secret';

suite('SecretManager Test Suite', () => {
    let secretManager: SecretManager;
    let mockContext: vscode.ExtensionContext;
    let mockSecrets: vscode.SecretStorage;
    let secretStore: Map<string, string>;
    let globalStateStore: Map<string, any>;

    // 设置测试环境
    setup(() => {
        // 模拟 SecretStorage
        secretStore = new Map();
        mockSecrets = {
            get: async (key: string) => secretStore.get(key),
            store: async (key: string, value: string) => {
                secretStore.set(key, value);
            },
            delete: async (key: string) => {
                secretStore.delete(key);
            },
            keys: async () => Array.from(secretStore.keys()),
            onDidChange: new vscode.EventEmitter<vscode.SecretStorageChangeEvent>().event
        };

        // 模拟 globalState
        globalStateStore = new Map();
        const mockGlobalState = {
            get: <T>(key: string, defaultValue?: T) => {
                return globalStateStore.has(key) ? globalStateStore.get(key) : defaultValue;
            },
            update: async (key: string, value: any) => {
                globalStateStore.set(key, value);
            },
            keys: () => Array.from(globalStateStore.keys()),
            setKeysForSync: () => {}
        };

        // 模拟 ExtensionContext
        mockContext = {
            secrets: mockSecrets,
            globalState: mockGlobalState,
            subscriptions: [],
            extensionUri: vscode.Uri.file('/test'),
            extensionPath: '/test',
            storagePath: '/test/storage',
            globalStoragePath: '/test/global',
            logPath: '/test/logs',
            extensionMode: vscode.ExtensionMode.Test,
            extension: {} as any,
            environmentVariableCollection: {} as any,
            storageUri: vscode.Uri.file('/test/storage'),
            globalStorageUri: vscode.Uri.file('/test/global'),
            logUri: vscode.Uri.file('/test/logs'),
            asAbsolutePath: (p: string) => p,
            workspaceState: {} as any,
            languageModelAccessInformation: {} as any
        };

        secretManager = new SecretManager(mockSecrets, mockContext);
    });

    // 清理测试环境
    teardown(() => {
        secretStore.clear();
        globalStateStore.clear();
    });

    test('should store and retrieve a secret', async () => {
        const id = 'test-secret-1';
        const value = 'my-secret-value';
        const metadata = {
            name: 'Test Secret',
            description: 'A test secret',
            createdAt: Date.now()
        };

        // 存储密钥
        await secretManager.set(id, value, metadata);

        // 检索密钥
        const retrieved = await secretManager.get(id);
        assert.strictEqual(retrieved, value, 'Retrieved value should match stored value');
    });

    test('should list secret metadata without values', async () => {
        const id1 = 'secret-1';
        const id2 = 'secret-2';

        await secretManager.set(id1, 'value1', {
            name: 'Secret 1',
            createdAt: Date.now()
        });

        await secretManager.set(id2, 'value2', {
            name: 'Secret 2',
            createdAt: Date.now()
        });

        const list = await secretManager.list();
        
        assert.strictEqual(list.length, 2, 'Should have 2 secrets');
        assert.strictEqual(list[0].name, 'Secret 1');
        assert.strictEqual(list[1].name, 'Secret 2');
        
        // 确保列表中不包含密钥值
        assert.ok(!('value' in list[0]), 'Metadata should not contain secret values');
    });

    test('should delete a secret', async () => {
        const id = 'secret-to-delete';
        
        await secretManager.set(id, 'value', {
            name: 'Delete Me',
            createdAt: Date.now()
        });

        // 确认存在
        let exists = await secretManager.exists(id);
        assert.strictEqual(exists, true, 'Secret should exist after creation');

        // 删除
        await secretManager.delete(id);

        // 确认已删除
        exists = await secretManager.exists(id);
        assert.strictEqual(exists, false, 'Secret should not exist after deletion');

        const value = await secretManager.get(id);
        assert.strictEqual(value, undefined, 'Deleted secret should return undefined');
    });

    test('should update usage statistics', async () => {
        const id = 'usage-test';
        
        await secretManager.set(id, 'value', {
            name: 'Usage Test',
            createdAt: Date.now()
        });

        // 第一次读取
        await secretManager.get(id);
        
        let list = await secretManager.list();
        let entry = list.find((e: SecretEntry) => e.id === id);
        
        assert.ok(entry, 'Entry should exist');
        assert.strictEqual(entry!.usageCount, 1, 'Usage count should be 1 after first read');
        assert.ok(entry!.lastUsed, 'Last used timestamp should be set');

        // 第二次读取
        await secretManager.get(id);
        
        list = await secretManager.list();
        entry = list.find((e: SecretEntry) => e.id === id);
        
        assert.strictEqual(entry!.usageCount, 2, 'Usage count should be 2 after second read');
    });

    test('should find secret by name', async () => {
        await secretManager.set('id1', 'value1', {
            name: 'GitHub Token',
            createdAt: Date.now()
        });

        const found = await secretManager.findByName('GitHub Token');
        
        assert.ok(found, 'Should find secret by name');
        assert.strictEqual(found!.name, 'GitHub Token');
        assert.strictEqual(found!.id, 'id1');
    });

    test('should update metadata without changing secret value', async () => {
        const id = 'metadata-test';
        const originalValue = 'original-value';
        
        await secretManager.set(id, originalValue, {
            name: 'Original Name',
            description: 'Original description',
            createdAt: Date.now()
        });

        // 更新元数据
        await secretManager.updateMetadata(id, {
            name: 'Updated Name',
            description: 'Updated description'
        });

        // 验证元数据已更新
        const list = await secretManager.list();
        const entry = list.find((e: SecretEntry) => e.id === id);
        
        assert.strictEqual(entry!.name, 'Updated Name');
        assert.strictEqual(entry!.description, 'Updated description');

        // 验证密钥值未改变
        const value = await secretManager.get(id);
        assert.strictEqual(value, originalValue, 'Secret value should remain unchanged');
    });

    test('should handle non-existent secret gracefully', async () => {
        const value = await secretManager.get('non-existent-id');
        assert.strictEqual(value, undefined, 'Should return undefined for non-existent secret');
    });

    test('should clear all secrets', async () => {
        await secretManager.set('s1', 'v1', { name: 'S1', createdAt: Date.now() });
        await secretManager.set('s2', 'v2', { name: 'S2', createdAt: Date.now() });
        await secretManager.set('s3', 'v3', { name: 'S3', createdAt: Date.now() });

        let list = await secretManager.list();
        assert.strictEqual(list.length, 3, 'Should have 3 secrets before clear');

        await secretManager.clear();

        list = await secretManager.list();
        assert.strictEqual(list.length, 0, 'Should have 0 secrets after clear');
    });

    test('should export and import metadata', async () => {
        await secretManager.set('s1', 'v1', { 
            name: 'Secret 1', 
            description: 'Desc 1',
            createdAt: Date.now() 
        });
        
        await secretManager.set('s2', 'v2', { 
            name: 'Secret 2',
            description: 'Desc 2', 
            createdAt: Date.now() 
        });

        // 导出
        const exported = await secretManager.exportMetadata();
        const parsed = JSON.parse(exported);
        
        assert.strictEqual(parsed.length, 2, 'Exported data should have 2 entries');

        // 清空
        await secretManager.clear();
        let list = await secretManager.list();
        assert.strictEqual(list.length, 0, 'Should be empty after clear');

        // 导入
        await secretManager.importMetadata(exported);
        list = await secretManager.list();
        
        assert.strictEqual(list.length, 2, 'Should have 2 entries after import');
        assert.strictEqual(list[0].name, 'Secret 1');
        assert.strictEqual(list[1].name, 'Secret 2');
    });
});
