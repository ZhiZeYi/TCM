/**
 * 密钥管理 TreeView
 * 显示和管理加密存储的密钥
 */

import * as vscode from 'vscode';
import { SecretManager } from '../services/SecretManager';
import { SecretEntry } from '../models/Secret';
import { SecretEditorPanel } from './SecretEditorPanel';
import { t } from '../utils/i18n';

/**
 * 密钥树节点
 */
export class SecretTreeItem extends vscode.TreeItem {
    public readonly secretId: string;
    
    constructor(
        public readonly secret: SecretEntry,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState = vscode.TreeItemCollapsibleState.None
    ) {
        super(secret.name, collapsibleState);
        this.secretId = secret.id;
        
        this.description = '******';  // 脱敏显示
        this.tooltip = this.buildTooltip();
        this.contextValue = 'secret';
        this.iconPath = new vscode.ThemeIcon('key');
    }

    private buildTooltip(): string {
        const parts = [
            `${t('secretName')}: ${this.secret.name}`,
            this.secret.description ? `${t('secretDesc')}: ${this.secret.description}` : '',
            `ID: ${this.secret.id}`,
            `${t('secretValue')}: ******`
        ].filter(Boolean);
        
        if (this.secret.lastUsed) {
            const lastUsed = new Date(this.secret.lastUsed).toLocaleString();
            parts.push(`Last used: ${lastUsed}`);
        }
        
        if (this.secret.usageCount) {
            parts.push(`Usage count: ${this.secret.usageCount}`);
        }
        
        return parts.join('\n');
    }
}

/**
 * 密钥树数据提供者
 */
export class SecretTreeProvider implements vscode.TreeDataProvider<SecretTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<SecretTreeItem | undefined | null | void> = 
        new vscode.EventEmitter<SecretTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<SecretTreeItem | undefined | null | void> = 
        this._onDidChangeTreeData.event;

    constructor(private secretManager: SecretManager) {}

    /**
     * 刷新树视图
     */
    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    /**
     * 获取树节点
     */
    getTreeItem(element: SecretTreeItem): vscode.TreeItem {
        return element;
    }

    /**
     * 获取子节点
     */
    async getChildren(element?: SecretTreeItem): Promise<SecretTreeItem[]> {
        if (element) {
            // 密钥节点没有子节点
            return [];
        }

        // 根级别：显示所有密钥
        const secrets = await this.secretManager.list();
        
        if (secrets.length === 0) {
            // 如果没有密钥，返回空数组（TreeView 会显示空状态）
            return [];
        }

        return secrets.map(secret => new SecretTreeItem(secret));
    }

    /**
     * 获取父节点
     */
    getParent(_element: SecretTreeItem): vscode.ProviderResult<SecretTreeItem> {
        return null;
    }
}

/**
 * 注册密钥管理命令
 */
export function registerSecretCommands(
    context: vscode.ExtensionContext,
    secretManager: SecretManager,
    treeProvider: SecretTreeProvider
): void {
    // 添加密钥
    const addSecret = vscode.commands.registerCommand('tcm.addSecret', () => {
        SecretEditorPanel.createOrShow(
            context.extensionUri,
            secretManager,
            undefined,
            () => treeProvider.refresh()
        );
    });

    // 编辑密钥
    const editSecret = vscode.commands.registerCommand('tcm.editSecret', (item: SecretTreeItem) => {
        SecretEditorPanel.createOrShow(
            context.extensionUri,
            secretManager,
            item.secretId,
            () => treeProvider.refresh()
        );
    });

    // 删除密钥
    const deleteSecret = vscode.commands.registerCommand('tcm.deleteSecret', async (item: SecretTreeItem) => {
        const confirm = await vscode.window.showWarningMessage(
            `${t('confirmDeleteSecret')}\n"${item.secret.name}"`,
            { modal: true },
            t('deleteButton')
        );

        if (confirm === t('deleteButton')) {
            await secretManager.delete(item.secret.id);
            treeProvider.refresh();
            vscode.window.showInformationMessage(`${t('secretDeleted')}: "${item.secret.name}"`);
        }
    });

    // 刷新密钥列表
    const refreshSecrets = vscode.commands.registerCommand('tcm.refreshSecrets', () => {
        treeProvider.refresh();
    });

    context.subscriptions.push(
        addSecret,
        editSecret,
        deleteSecret,
        refreshSecrets
    );
}

/**
 * 生成 UUID
 */
function generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}
