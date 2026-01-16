/**
 * SSHTreeView - TreeView for displaying and managing SSH connections
 * 支持全局和工作区SSH连接，带有可视化区分
 */

import * as vscode from 'vscode';
import { SSHManager } from '../services/SSHManager';
import { SSHConnection, SSHScope } from '../models/SSHConnection';
import { SSHEditorPanel } from './SSHEditorPanel';
import { SecretManager } from '../services/SecretManager';
import { t } from '../utils/i18n';

export class SSHTreeProvider implements vscode.TreeDataProvider<SSHTreeItem | GroupTreeItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<SSHTreeItem | GroupTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    constructor(private sshManager: SSHManager) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: SSHTreeItem | GroupTreeItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: SSHTreeItem | GroupTreeItem): Thenable<(SSHTreeItem | GroupTreeItem)[]> {
        if (!element) {
            // Root level: show Global and Workspace groups
            const connections = this.sshManager.getAllConnections();
            const globalConnections = connections.filter(c => c.scope === 'global');
            const workspaceConnections = connections.filter(c => c.scope === 'workspace');
            
            const groups: GroupTreeItem[] = [];
            
            // Global group
            groups.push(new GroupTreeItem(
                'global',
                `${t('ssh.global')} (${globalConnections.length})`,
                globalConnections.length > 0
            ));
            
            // Workspace group
            groups.push(new GroupTreeItem(
                'workspace',
                `${t('ssh.workspace')} (${workspaceConnections.length})`,
                workspaceConnections.length > 0
            ));
            
            return Promise.resolve(groups);
        }
        
        // Group children: show connections in that group
        if (element instanceof GroupTreeItem) {
            const connections = this.sshManager.getAllConnections();
            const filtered = connections.filter(c => c.scope === element.scope);
            return Promise.resolve(filtered.map(conn => new SSHTreeItem(conn)));
        }
        
        return Promise.resolve([]);
    }
}

/**
 * Group node for Global/Workspace categories
 */
class GroupTreeItem extends vscode.TreeItem {
    constructor(
        public readonly scope: SSHScope,
        public readonly label: string,
        hasChildren: boolean
    ) {
        // Always show as expandable, expanded if has children, collapsed if empty
        super(label, hasChildren ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed);
        
        this.contextValue = `sshGroup-${scope}`;
        this.iconPath = new vscode.ThemeIcon(scope === 'global' ? 'globe' : 'folder');
    }
}

/**
 * SSH Connection item
 */
class SSHTreeItem extends vscode.TreeItem {
    constructor(public readonly connection: SSHConnection) {
        super(connection.name, vscode.TreeItemCollapsibleState.None);
        
        this.description = `${connection.username}@${connection.host}:${connection.port}`;
        this.tooltip = this.buildTooltip();
        this.contextValue = `sshConnection-${connection.scope}`;
        
        // Icon based on connection state and auth type
        if (!connection.isActive) {
            this.iconPath = new vscode.ThemeIcon('circle-slash', new vscode.ThemeColor('disabledForeground'));
        } else if (connection.authType === 'privateKey') {
            this.iconPath = new vscode.ThemeIcon('key');
        } else {
            this.iconPath = new vscode.ThemeIcon('lock');
        }
        
        // Command to connect
        this.command = {
            command: 'tcm.ssh.connect',
            title: 'Connect SSH',
            arguments: [connection.id]
        };
    }

    private buildTooltip(): vscode.MarkdownString {
        const md = new vscode.MarkdownString();
        md.appendMarkdown(`**${this.connection.name}**\n\n`);
        
        if (this.connection.description) {
            md.appendMarkdown(`${this.connection.description}\n\n`);
        }
        
        md.appendMarkdown(`- **${t('ssh.host')}**: ${this.connection.host}\n`);
        md.appendMarkdown(`- **${t('ssh.port')}**: ${this.connection.port}\n`);
        md.appendMarkdown(`- **${t('ssh.username')}**: ${this.connection.username}\n`);
        md.appendMarkdown(`- **${t('ssh.authType')}**: ${this.connection.authType === 'password' ? t('ssh.password') : t('ssh.privateKey')}\n`);
        
        if (this.connection.remoteWorkDir) {
            md.appendMarkdown(`- **${t('ssh.workDir')}**: ${this.connection.remoteWorkDir}\n`);
        }
        
        if (this.connection.tags && this.connection.tags.length > 0) {
            md.appendMarkdown(`- **${t('ssh.tags')}**: ${this.connection.tags.join(', ')}\n`);
        }
        
        if (this.connection.lastUsedAt) {
            const lastUsed = new Date(this.connection.lastUsedAt).toLocaleString();
            md.appendMarkdown(`\n*${t('ssh.lastUsed')}: ${lastUsed}*\n`);
        }
        
        md.appendMarkdown(`\n---\n`);
        md.appendMarkdown(`*${t('ssh.clickToConnect')}*`);
        
        return md;
    }
}

/**
 * Register all SSH-related commands
 */
export function registerSSHCommands(
    context: vscode.ExtensionContext,
    sshManager: SSHManager,
    treeProvider: SSHTreeProvider,
    secretManager: SecretManager
): void {
    // Refresh tree view
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.refresh', () => {
            treeProvider.refresh();
        })
    );

    // Add new SSH connection
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.add', async (node?: GroupTreeItem) => {
            const scope: SSHScope = node?.scope || 'global';
            await SSHEditorPanel.createOrShow(context.extensionUri, sshManager, secretManager, undefined, scope);
            treeProvider.refresh();
        })
    );

    // Edit SSH connection
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.edit', async (item: SSHTreeItem) => {
            await SSHEditorPanel.createOrShow(context.extensionUri, sshManager, secretManager, item.connection);
            treeProvider.refresh();
        })
    );

    // Delete SSH connection
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.delete', async (item: SSHTreeItem) => {
            const answer = await vscode.window.showWarningMessage(
                t('ssh.confirmDelete', item.connection.name),
                { modal: true },
                t('common.yes'),
                t('common.no')
            );

            if (answer === t('common.yes')) {
                sshManager.deleteConnection(item.connection.id);
                treeProvider.refresh();
                vscode.window.showInformationMessage(t('ssh.deleted', item.connection.name));
            }
        })
    );

    // Toggle connection active state
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.toggle', async (item: SSHTreeItem) => {
            sshManager.toggleConnection(item.connection.id);
            treeProvider.refresh();
        })
    );

    // Duplicate connection
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.duplicate', async (item: SSHTreeItem) => {
            sshManager.duplicateConnection(item.connection.id);
            treeProvider.refresh();
            vscode.window.showInformationMessage(t('ssh.duplicated', item.connection.name));
        })
    );

    // Connect to SSH
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.connect', async (connectionId: string) => {
            const connection = sshManager.getConnection(connectionId);
            if (!connection) {
                vscode.window.showErrorMessage(t('ssh.notFound'));
                return;
            }

            if (!connection.isActive) {
                vscode.window.showWarningMessage(t('ssh.disabled', connection.name));
                return;
            }

            try {
                // Import SSHLauncher dynamically to avoid circular dependency
                const { SSHLauncher } = await import('../services/SSHLauncher.js');
                const launcher = new SSHLauncher(secretManager);
                await launcher.connect(connection);
                
                // Update last used time
                sshManager.updateLastUsed(connectionId);
                treeProvider.refresh();
            } catch (error) {
                vscode.window.showErrorMessage(t('ssh.connectFailed', (error as Error).message));
            }
        })
    );

    // Copy connection details to clipboard
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.copyDetails', async (item: SSHTreeItem) => {
            const details = `ssh ${item.connection.username}@${item.connection.host} -p ${item.connection.port}`;
            await vscode.env.clipboard.writeText(details);
            vscode.window.showInformationMessage(t('ssh.copiedToClipboard'));
        })
    );

    // Search connections
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.search', async () => {
            const keyword = await vscode.window.showInputBox({
                prompt: t('ssh.searchPrompt'),
                placeHolder: t('ssh.searchPlaceholder')
            });

            if (keyword) {
                const results = sshManager.searchConnections(keyword);
                if (results.length === 0) {
                    vscode.window.showInformationMessage(t('ssh.noResults'));
                } else {
                    const items = results.map(conn => ({
                        label: conn.name,
                        description: `${conn.username}@${conn.host}:${conn.port}`,
                        detail: conn.description,
                        connectionId: conn.id
                    }));

                    const selected = await vscode.window.showQuickPick(items, {
                        placeHolder: t('ssh.selectConnection')
                    });

                    if (selected) {
                        await vscode.commands.executeCommand('tcm.ssh.connect', selected.connectionId);
                    }
                }
            }
        })
    );

    // Show recent connections
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.showRecent', async () => {
            const recent = sshManager.getRecentConnections(10);
            if (recent.length === 0) {
                vscode.window.showInformationMessage(t('ssh.noRecent'));
                return;
            }

            const items = recent.map(conn => ({
                label: conn.name,
                description: `${conn.username}@${conn.host}:${conn.port}`,
                detail: conn.lastUsedAt ? new Date(conn.lastUsedAt).toLocaleString() : '',
                connectionId: conn.id
            }));

            const selected = await vscode.window.showQuickPick(items, {
                placeHolder: t('ssh.selectRecentConnection')
            });

            if (selected) {
                await vscode.commands.executeCommand('tcm.ssh.connect', selected.connectionId);
            }
        })
    );

    // Export connections
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.ssh.export', async () => {
            const exported = sshManager.exportConnections();
            const json = JSON.stringify(exported, null, 2);
            
            const doc = await vscode.workspace.openTextDocument({
                content: json,
                language: 'json'
            });
            
            await vscode.window.showTextDocument(doc);
        })
    );
}
