/**
 * ProfileManager 单元测试示例
 * 
 * 演示如何：
 * - Mock 文件系统操作
 * - Mock VS Code API
 * - 测试 CRUD 操作
 * - 测试继承逻辑
 * - 测试 .env 文件导入
 */

import * as assert from 'assert';
import * as path from 'path';
import * as fs from 'fs';
import * as vscode from 'vscode';
import { ProfileManager, ProfileStorage } from '../services/ProfileManager';
import { TerminalProfile, EnvVarItem, VarType } from '../models/Profile';

suite('ProfileManager Test Suite', () => {
    let profileManager: ProfileManager;
    let tempGlobalDir: string;
    let tempWorkspaceDir: string;
    let mockWorkspaceFolders: vscode.WorkspaceFolder[];

    // ========== 测试环境设置 ==========

    setup(() => {
        // 创建临时测试目录
        const tempBase = path.join(__dirname, '.test-temp');
        tempGlobalDir = path.join(tempBase, 'global-storage');
        tempWorkspaceDir = path.join(tempBase, 'workspace');

        // 确保目录存在
        fs.mkdirSync(path.join(tempWorkspaceDir, '.vscode'), { recursive: true });
        fs.mkdirSync(tempGlobalDir, { recursive: true });

        // 模拟工作区文件夹
        mockWorkspaceFolders = [{
            uri: vscode.Uri.file(tempWorkspaceDir),
            name: 'test-workspace',
            index: 0
        }];

        // 创建 ProfileManager 实例
        profileManager = new ProfileManager(tempGlobalDir, mockWorkspaceFolders);
    });

    // 清理测试环境
    teardown(() => {
        const tempBase = path.join(__dirname, '.test-temp');
        if (fs.existsSync(tempBase)) {
            fs.rmSync(tempBase, { recursive: true, force: true });
        }
    });

    // ========== 基础功能测试 ==========

    suite('Basic CRUD Operations', () => {

        test('should create a global profile', () => {
            const variables: EnvVarItem[] = [
                { key: 'API_KEY', value: 'test-key', type: 'literal', isActive: true },
                { key: 'DEBUG', value: 'true', type: 'literal', isActive: true }
            ];

            const profile = profileManager.createProfile(
                'Test Profile',
                'A test profile description',
                variables,
                false // isWorkspace = false -> global profile
            );

            // 验证返回的 profile
            assert.ok(profile.id, 'Profile should have an ID');
            assert.strictEqual(profile.name, 'Test Profile');
            assert.strictEqual(profile.scope, 'global');
            assert.strictEqual(profile.variables.length, 2);

            // 验证可以通过 ID 检索
            const retrieved = profileManager.getProfile(profile.id);
            assert.ok(retrieved, 'Profile should be retrievable');
            assert.strictEqual(retrieved!.name, 'Test Profile');
        });

        test('should create a workspace profile', () => {
            const variables: EnvVarItem[] = [
                { key: 'NODE_ENV', value: 'development', type: 'literal', isActive: true }
            ];

            const profile = profileManager.createProfile(
                'Workspace Dev',
                'Development settings',
                variables,
                true // isWorkspace = true -> workspace profile
            );

            assert.strictEqual(profile.scope, 'workspace');

            // 验证工作区配置文件已创建
            const wsFile = path.join(tempWorkspaceDir, '.vscode', 'tcm.json');
            assert.ok(fs.existsSync(wsFile), 'Workspace profile file should exist');
        });

        test('should update an existing profile', () => {
            const profile = profileManager.createProfile(
                'Original Name',
                'Original description',
                [{ key: 'KEY1', value: 'value1', type: 'literal', isActive: true }],
                false
            );

            // 更新 profile
            const updated = profileManager.updateProfile(profile.id, {
                name: 'Updated Name',
                description: 'Updated description'
            });

            assert.strictEqual(updated, true, 'Update should succeed');

            // 验证更新生效
            const retrieved = profileManager.getProfile(profile.id);
            assert.strictEqual(retrieved!.name, 'Updated Name');
            assert.strictEqual(retrieved!.description, 'Updated description');
        });

        test('should delete a profile', () => {
            const profile = profileManager.createProfile(
                'To Delete',
                '',
                [],
                false
            );

            // 确认存在
            assert.ok(profileManager.getProfile(profile.id));

            // 删除
            const deleted = profileManager.deleteProfile(profile.id);
            assert.strictEqual(deleted, true, 'Delete should succeed');

            // 确认已删除
            assert.strictEqual(profileManager.getProfile(profile.id), undefined);
        });

        test('should return false when updating non-existent profile', () => {
            const result = profileManager.updateProfile('non-existent-id', {
                name: 'New Name'
            });
            assert.strictEqual(result, false);
        });

        test('should return false when deleting non-existent profile', () => {
            const result = profileManager.deleteProfile('non-existent-id');
            assert.strictEqual(result, false);
        });
    });

    // ========== 列表功能测试 ==========

    suite('Profile Listing', () => {

        test('should list all profiles (global + workspace)', () => {
            // 创建全局配置
            profileManager.createProfile('Global 1', '', [], false);
            profileManager.createProfile('Global 2', '', [], false);

            // 创建工作区配置
            profileManager.createProfile('Workspace 1', '', [], true);

            const allProfiles = profileManager.getAllProfiles();
            assert.strictEqual(allProfiles.length, 3, 'Should have 3 profiles total');

            const globalCount = allProfiles.filter(p => p.scope === 'global').length;
            const wsCount = allProfiles.filter(p => p.scope === 'workspace').length;

            assert.strictEqual(globalCount, 2, 'Should have 2 global profiles');
            assert.strictEqual(wsCount, 1, 'Should have 1 workspace profile');
        });

        test('should return empty array when no profiles exist', () => {
            const allProfiles = profileManager.getAllProfiles();
            assert.strictEqual(allProfiles.length, 0);
        });
    });

    // ========== 继承功能测试 ==========

    suite('Profile Inheritance', () => {

        test('should resolve profile with inheritance', () => {
            // 创建父配置
            const parent = profileManager.createProfile(
                'Base Config',
                'Base configuration',
                [
                    { key: 'ENV', value: 'production', type: 'literal', isActive: true },
                    { key: 'LOG_LEVEL', value: 'info', type: 'literal', isActive: true }
                ],
                false
            );

            // 创建子配置，继承父配置
            const child = profileManager.createProfile(
                'Dev Config',
                'Development overrides',
                [
                    { key: 'ENV', value: 'development', type: 'literal', isActive: true },
                    { key: 'DEBUG', value: 'true', type: 'literal', isActive: true }
                ],
                false,
                parent.id // inherits from parent
            );

            // 解析继承后的配置
            const resolved = profileManager.resolveProfile(child.id);

            assert.ok(resolved, 'Resolved profile should exist');

            // 验证变量合并：子配置覆盖父配置
            const envVar = resolved!.variables.find(v => v.key === 'ENV');
            assert.strictEqual(envVar?.value, 'development', 'Child should override parent ENV');

            // 验证父配置变量被继承
            const logVar = resolved!.variables.find(v => v.key === 'LOG_LEVEL');
            assert.strictEqual(logVar?.value, 'info', 'Parent LOG_LEVEL should be inherited');

            // 验证子配置独有变量
            const debugVar = resolved!.variables.find(v => v.key === 'DEBUG');
            assert.strictEqual(debugVar?.value, 'true', 'Child DEBUG should exist');

            // 验证总变量数量
            assert.strictEqual(resolved!.variables.length, 3, 'Should have 3 merged variables');
        });

        test('should return profile as-is when no inheritance', () => {
            const profile = profileManager.createProfile(
                'Standalone',
                '',
                [{ key: 'KEY', value: 'value', type: 'literal', isActive: true }],
                false
            );

            const resolved = profileManager.resolveProfile(profile.id);
            assert.deepStrictEqual(resolved, profile);
        });

        test('should handle missing parent gracefully', () => {
            // 手动创建一个引用不存在父配置的配置
            const child = profileManager.createProfile(
                'Orphan Child',
                '',
                [{ key: 'KEY', value: 'value', type: 'literal', isActive: true }],
                false,
                'non-existent-parent-id'
            );

            // 解析应该返回子配置本身（不抛出错误）
            const resolved = profileManager.resolveProfile(child.id);
            assert.ok(resolved, 'Should still return the child profile');
            assert.strictEqual(resolved!.name, 'Orphan Child');
        });
    });

    // ========== .env 文件导入测试 ==========

    suite('.env File Import', () => {

        test('should import variables from .env file', async () => {
            // 创建测试 .env 文件
            const envFilePath = path.join(tempWorkspaceDir, '.env.test');
            const envContent = `
# This is a comment
API_KEY=my-secret-key
DATABASE_URL=postgresql://localhost:5432/mydb
NODE_ENV=production

# Empty lines and comments should be ignored

DEBUG=true
`;
            fs.writeFileSync(envFilePath, envContent);

            // 导入
            const profile = await profileManager.importFromEnvFile(
                envFilePath,
                'Imported Config',
                false
            );

            // 验证导入的变量
            assert.strictEqual(profile.name, 'Imported Config');
            assert.strictEqual(profile.variables.length, 4, 'Should import 4 variables');

            const apiKey = profile.variables.find(v => v.key === 'API_KEY');
            assert.strictEqual(apiKey?.value, 'my-secret-key');

            const dbUrl = profile.variables.find(v => v.key === 'DATABASE_URL');
            assert.strictEqual(dbUrl?.value, 'postgresql://localhost:5432/mydb');

            const nodeEnv = profile.variables.find(v => v.key === 'NODE_ENV');
            assert.strictEqual(nodeEnv?.value, 'production');

            // 验证所有导入的变量类型都是 literal
            assert.ok(
                profile.variables.every(v => v.type === 'literal'),
                'All imported variables should be literal type'
            );
        });

        test('should handle quoted values in .env file', async () => {
            const envFilePath = path.join(tempWorkspaceDir, '.env.quoted');
            const envContent = `
SINGLE_QUOTED='single quoted value'
DOUBLE_QUOTED="double quoted value"
`;
            fs.writeFileSync(envFilePath, envContent);

            const profile = await profileManager.importFromEnvFile(
                envFilePath,
                'Quoted Values',
                true
            );

            const single = profile.variables.find(v => v.key === 'SINGLE_QUOTED');
            assert.strictEqual(single?.value, 'single quoted value');

            const double = profile.variables.find(v => v.key === 'DOUBLE_QUOTED');
            assert.strictEqual(double?.value, 'double quoted value');
        });
    });

    // ========== 模板功能测试 ==========

    suite('Templates', () => {

        test('should return predefined templates', async () => {
            const templates = await profileManager.getTemplates();

            assert.ok(templates.length > 0, 'Should have at least one template');

            // 验证模板结构
            const gitTemplate = templates.find((t: TerminalProfile) => t.name === 'Git Development');
            assert.ok(gitTemplate, 'Git template should exist');
            assert.ok(gitTemplate!.variables.length > 0, 'Template should have variables');
        });

        test('should create profile from template', async () => {
            const profile = await profileManager.createFromTemplate('Node.js Development', false);

            assert.strictEqual(profile.name, 'Node.js Development');
            assert.strictEqual(profile.scope, 'global');

            // 验证模板变量已复制
            const nodeEnv = profile.variables.find((v: EnvVarItem) => v.key === 'NODE_ENV');
            assert.ok(nodeEnv, 'Should have NODE_ENV variable from template');
        });

        test('should throw error for non-existent template', async () => {
            await assert.rejects(
                async () => await profileManager.createFromTemplate('Non-Existent Template', false),
                /Template not found/
            );
        });
    });

    // ========== 持久化测试 ==========

    suite('Persistence', () => {

        test('should persist global profiles to file', () => {
            profileManager.createProfile('Persistent', '', [], false);

            // 验证文件已创建
            const globalFile = path.join(tempGlobalDir, 'profiles.json');
            assert.ok(fs.existsSync(globalFile), 'Global profiles file should exist');

            // 验证文件内容
            const content = JSON.parse(fs.readFileSync(globalFile, 'utf-8')) as ProfileStorage;
            assert.strictEqual(content.profiles.length, 1);
            assert.strictEqual(content.profiles[0].name, 'Persistent');
        });

        test('should load profiles on initialization', () => {
            // 预先写入配置文件
            const globalFile = path.join(tempGlobalDir, 'profiles.json');
            const storage: ProfileStorage = {
                version: '1.0.0',
                profiles: [{
                    id: 'pre-existing-id',
                    name: 'Pre-Existing',
                    description: 'Created before manager init',
                    scope: 'global',
                    variables: [],
                    timestamp: Date.now()
                }]
            };
            fs.writeFileSync(globalFile, JSON.stringify(storage));

            // 创建新的 ProfileManager 实例
            const newManager = new ProfileManager(tempGlobalDir, mockWorkspaceFolders);

            // 验证预存配置已加载
            const profile = newManager.getProfile('pre-existing-id');
            assert.ok(profile, 'Pre-existing profile should be loaded');
            assert.strictEqual(profile!.name, 'Pre-Existing');
        });
    });

    // ========== 边界情况测试 ==========

    suite('Edge Cases', () => {

        test('should handle empty variables array', () => {
            const profile = profileManager.createProfile('Empty Vars', '', [], false);
            assert.strictEqual(profile.variables.length, 0);
        });

        test('should handle special characters in variable values', () => {
            const variables: EnvVarItem[] = [
                {
                    key: 'SPECIAL',
                    value: 'value with "quotes" and \'apostrophes\'',
                    type: 'literal',
                    isActive: true
                },
                {
                    key: 'UNICODE',
                    value: '你好世界 🌍',
                    type: 'literal',
                    isActive: true
                }
            ];

            const profile = profileManager.createProfile('Special Chars', '', variables, false);

            const retrieved = profileManager.getProfile(profile.id);
            assert.strictEqual(retrieved!.variables[0].value, 'value with "quotes" and \'apostrophes\'');
            assert.strictEqual(retrieved!.variables[1].value, '你好世界 🌍');
        });

        test('should generate unique IDs for each profile', () => {
            const ids = new Set<string>();

            for (let i = 0; i < 100; i++) {
                const profile = profileManager.createProfile(`Profile ${i}`, '', [], false);
                assert.ok(!ids.has(profile.id), `ID collision detected: ${profile.id}`);
                ids.add(profile.id);
            }
        });

        test('should update timestamp on profile update', async () => {
            const profile = profileManager.createProfile('Timestamped', '', [], false);
            const originalTimestamp = profile.timestamp;

            // 等待一小段时间以确保时间戳不同
            await new Promise(resolve => setTimeout(resolve, 10));

            profileManager.updateProfile(profile.id, { description: 'Updated' });

            const updated = profileManager.getProfile(profile.id);
            assert.ok(
                updated!.timestamp > originalTimestamp,
                'Timestamp should be updated'
            );
        });
    });
});
