/**
 * ProfileTreeView - TreeView for displaying and managing terminal profiles
 * Supports both global and workspace profiles with visual differentiation
 */

import * as vscode from 'vscode';
import { ProfileManager } from '../services/ProfileManager';
import { TerminalLauncher } from '../services/TerminalLauncher';
import { SecretManager } from '../services/SecretManager';
import { TemplateService } from '../services/TemplateService';
import { ProfileEditorPanel } from './ProfileEditorPanel';
import { SystemEnvEditorPanel } from './SystemEnvEditorPanel';
import { TemplateSelectorPanel } from './TemplateSelectorPanel';
import { TerminalProfile } from '../models/Profile';
import { t } from '../utils/i18n';

export class ProfileTreeProvider implements vscode.TreeDataProvider<ProfileTreeItem | GroupTreeItem | SystemEnvTreeItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<ProfileTreeItem | GroupTreeItem | SystemEnvTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    constructor(private profileManager: ProfileManager) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: ProfileTreeItem | GroupTreeItem | SystemEnvTreeItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: ProfileTreeItem | GroupTreeItem | SystemEnvTreeItem): Thenable<(ProfileTreeItem | GroupTreeItem | SystemEnvTreeItem)[]> {
        if (!element) {
            // Root level: show Global and Workspace groups
            const profiles = this.profileManager.getAllProfiles();
            const globalProfiles = profiles.filter(p => p.scope === 'global');
            const workspaceProfiles = profiles.filter(p => p.scope === 'workspace');
            
            const groups: GroupTreeItem[] = [];
            
            // Global group first
            groups.push(new GroupTreeItem(
                'global',
                `Global (${globalProfiles.length})`,
                globalProfiles.length > 0
            ));
            
            // Workspace group second
            groups.push(new GroupTreeItem(
                'workspace',
                `Workspace (${workspaceProfiles.length})`,
                workspaceProfiles.length > 0
            ));
            
            return Promise.resolve(groups);
        }
        
        // Group children: show profiles in that group
        if (element instanceof GroupTreeItem) {
            const items: (ProfileTreeItem | SystemEnvTreeItem)[] = [];
            
            // For global group, add System Environment item first
            if (element.scope === 'global') {
                items.push(new SystemEnvTreeItem());
            }
            
            // Then add profiles
            const profiles = this.profileManager.getAllProfiles();
            const filtered = profiles.filter(p => p.scope === element.scope);
            items.push(...filtered.map(profile => new ProfileTreeItem(profile, this.profileManager)));
            
            return Promise.resolve(items);
        }
        
        return Promise.resolve([]);
    }
}

/**
 * Group node for Global/Workspace categories
 */
export class GroupTreeItem extends vscode.TreeItem {
    constructor(
        public readonly scope: 'global' | 'workspace',
        label: string,
        hasChildren: boolean
    ) {
        super(
            label,
            hasChildren 
                ? vscode.TreeItemCollapsibleState.Expanded 
                : vscode.TreeItemCollapsibleState.Collapsed
        );
        
        this.iconPath = new vscode.ThemeIcon(
            scope === 'global' ? 'globe' : 'folder-library'
        );
        this.contextValue = `${scope}Group`;
        this.tooltip = scope === 'global' 
            ? 'Profiles available across all workspaces'
            : 'Profiles specific to this workspace';
    }
}

/**
 * System Environment node for viewing/editing system environment variables
 */
export class SystemEnvTreeItem extends vscode.TreeItem {
    constructor() {
        super('System Environment', vscode.TreeItemCollapsibleState.None);
        
        this.iconPath = new vscode.ThemeIcon('settings-gear');
        this.contextValue = 'systemEnv';
        this.tooltip = 'View and edit system environment variables';
        
        // Click to open system environment editor
        this.command = {
            command: 'tcm.viewSystemEnv',
            title: 'View System Environment',
            arguments: [this]
        };
    }
}

export class ProfileTreeItem extends vscode.TreeItem {
    constructor(
        public readonly profile: TerminalProfile,
        private profileManager: ProfileManager
    ) {
        super(profile.name, vscode.TreeItemCollapsibleState.None);

        this.description = profile.description;
        
        // Resolve profile with inheritance for tooltip
        const resolved = profileManager.resolveProfile(profile.id);
        const varCount = resolved?.variables.length || 0;
        
        let tooltip = `${profile.name}\n${profile.description || ''}\n`;
        tooltip += `${t('variables')}: ${varCount}`;
        
        if (profile.inherits) {
            const parent = profileManager.getProfile(profile.inherits);
            tooltip += `\n${t('extendsFrom')}: ${parent?.name || profile.inherits}`;
        }
        
        this.tooltip = tooltip;

        // Use profile's custom icon or default based on scope
        if (profile.icon) {
            this.iconPath = new vscode.ThemeIcon(profile.icon);
        } else {
            this.iconPath = new vscode.ThemeIcon('symbol-variable');
        }

        this.contextValue = profile.scope === 'workspace' ? 'workspaceProfile' : 'globalProfile';

        // Click to edit
        this.command = {
            command: 'tcm.editProfile',
            title: t('editConfig'),
            arguments: [this]
        };
    }
}

/**
 * Register all profile-related commands
 */
export function registerProfileCommands(
    context: vscode.ExtensionContext,
    profileManager: ProfileManager,
    treeProvider: ProfileTreeProvider,
    terminalLauncher: TerminalLauncher,
    secretManager: SecretManager,
    templateService?: TemplateService
): void {
    // Add new profile
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.addProfile', () => {
            ProfileEditorPanel.createOrShow(
                context.extensionUri,
                profileManager,
                secretManager,
                undefined,
                () => treeProvider.refresh(),
                templateService
            );
        })
    );

    // View system environment variables
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.viewSystemEnv', () => {
            SystemEnvEditorPanel.createOrShow(context.extensionUri);
        })
    );

    // Edit profile
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.editProfile', (item: ProfileTreeItem) => {
            ProfileEditorPanel.createOrShow(
                context.extensionUri,
                profileManager,
                secretManager,
                item.profile,
                () => treeProvider.refresh(),
                templateService
            );
        })
    );

    // Delete profile
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.deleteProfile', async (item: ProfileTreeItem) => {
            const confirm = await vscode.window.showWarningMessage(
                `${t('confirmDelete')} "${item.profile.name}"?`,
                { modal: true },
                t('deleteButton')
            );

            if (confirm === t('deleteButton')) {
                profileManager.deleteProfile(item.profile.id);
                treeProvider.refresh();
                vscode.window.showInformationMessage(t('profileDeleted'));
            }
        })
    );

    // Duplicate profile
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.duplicateProfile', async (item: ProfileTreeItem) => {
            const originalName = item.profile.name;
            const newName = await vscode.window.showInputBox({
                prompt: 'Enter name for the duplicated profile',
                value: `${originalName} (Copy)`,
                validateInput: (value) => {
                    if (!value.trim()) {
                        return 'Profile name cannot be empty';
                    }
                    // Check if name already exists
                    const existing = profileManager.getAllProfiles().find(p => p.name === value.trim());
                    if (existing) {
                        return 'A profile with this name already exists';
                    }
                    return null;
                }
            });

            if (!newName) {
                return; // User cancelled
            }

            // Create new profile with same data
            const newProfile = profileManager.createProfile(
                newName.trim(),
                item.profile.description || '',
                item.profile.variables,
                item.profile.scope === 'workspace',
                item.profile.inherits
            );

            // Copy additional properties
            profileManager.updateProfile(newProfile.id, {
                icon: item.profile.icon,
                color: item.profile.color,
                autoRun: item.profile.autoRun
            });

            treeProvider.refresh();
            vscode.window.showInformationMessage(`Profile duplicated: "${newName}"`);
        })
    );

    // Apply profile to active terminal
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.applyProfile', async (item: ProfileTreeItem) => {
            // Resolve with inheritance
            const resolved = profileManager.resolveProfile(item.profile.id);
            if (!resolved) {
                vscode.window.showErrorMessage(t('profileNotFound'));
                return;
            }

            try {
                // Use TerminalLauncher's applyToExisting method for active terminal
                await terminalLauncher.applyToExisting(resolved);
                vscode.window.showInformationMessage(
                    `${t('applied')}: "${item.profile.name}" (${resolved.variables.length} variables)`
                );
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to apply profile: ${error}`);
            }
        })
    );

    // Launch new terminal with profile
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.launchProfile', async (item: ProfileTreeItem) => {
            // Resolve with inheritance
            const resolved = profileManager.resolveProfile(item.profile.id);
            if (!resolved) {
                vscode.window.showErrorMessage(t('profileNotFound'));
                return;
            }

            try {
                await terminalLauncher.launch(resolved);
                vscode.window.showInformationMessage(
                    `${t('terminalLaunched')}: "${item.profile.name}"`
                );
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to launch terminal: ${error}`);
            }
        })
    );

    // Create from template - open template selector panel
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.createFromTemplate', async () => {
            if (templateService) {
                // Open template selector panel in the right tab
                TemplateSelectorPanel.createOrShow(
                    context.extensionUri,
                    templateService,
                    profileManager,
                    () => treeProvider.refresh()
                );
            } else {
                // Fallback to QuickPick if templateService not available
                const templates = await profileManager.getTemplates();
                const selected = await vscode.window.showQuickPick(
                    templates.map(t => ({
                        label: t.name,
                        description: t.description,
                        template: t
                    })),
                    { placeHolder: t('selectTemplate') }
                );

                if (!selected) {
                    return;
                }

                const scope = await vscode.window.showQuickPick(
                    [
                        { label: t('global'), value: false },
                        { label: t('workspace'), value: true }
                    ],
                    { placeHolder: t('selectScope') }
                );

                if (scope === undefined) {
                    return;
                }

                try {
                    await profileManager.createFromTemplate(selected.template.name, scope.value);
                    treeProvider.refresh();
                    vscode.window.showInformationMessage(t('templateCreated'));
                } catch (error) {
                    vscode.window.showErrorMessage(t('createFailed') + ': ' + error);
                }
            }
        })
    );

    // Copy profile commands
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.copyProfileCommands', async (item: ProfileTreeItem) => {
            try {
                // Resolve with inheritance
                const resolved = profileManager.resolveProfile(item.profile.id);
                if (!resolved) {
                    vscode.window.showErrorMessage(t('profileNotFound'));
                    return;
                }

                // Generate cross-platform commands
                const commands = generateCrossPlatformCommands(resolved);
                
                // Copy to clipboard
                await vscode.env.clipboard.writeText(commands);
                
                vscode.window.showInformationMessage(
                    t('commandsCopied') + ': ' + resolved.variables.length + ' ' + t('variables')
                );
            } catch (error) {
                vscode.window.showErrorMessage(t('copyFailed') + ': ' + error);
            }
        })
    );

    // Refresh tree view
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.refreshProfiles', () => {
            treeProvider.refresh();
        })
    );

    // Export profile as JSON
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.exportProfileJson', async (item: ProfileTreeItem) => {
            try {
                const uri = await vscode.window.showSaveDialog({
                    defaultUri: vscode.Uri.file(`${item.profile.name}.json`),
                    filters: {
                        'JSON Files': ['json']
                    },
                    saveLabel: t('exportToJson')
                });

                if (!uri) {
                    return;
                }

                await profileManager.exportToJson(item.profile.id, uri.fsPath);
                vscode.window.showInformationMessage(`${t('exportSuccess')}: ${uri.fsPath}`);
            } catch (error) {
                vscode.window.showErrorMessage(`${t('exportFailed')}: ${error}`);
            }
        })
    );

    // Export profile as .env
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.exportProfileEnv', async (item: ProfileTreeItem) => {
            try {
                const uri = await vscode.window.showSaveDialog({
                    defaultUri: vscode.Uri.file(`${item.profile.name}.env`),
                    filters: {
                        'Env Files': ['env'],
                        'All Files': ['*']
                    },
                    saveLabel: t('exportToEnv')
                });

                if (!uri) {
                    return;
                }

                await profileManager.exportToEnvFile(item.profile.id, uri.fsPath);
                vscode.window.showInformationMessage(`${t('exportSuccess')}: ${uri.fsPath}`);
            } catch (error) {
                vscode.window.showErrorMessage(`${t('exportFailed')}: ${error}`);
            }
        })
    );

    // Import profile from JSON
    context.subscriptions.push(
        vscode.commands.registerCommand('tcm.importProfileJson', async () => {
            try {
                const uris = await vscode.window.showOpenDialog({
                    canSelectMany: false,
                    filters: {
                        'JSON Files': ['json']
                    },
                    openLabel: t('importFromJson')
                });

                if (!uris || uris.length === 0) {
                    return;
                }

                const scope = await vscode.window.showQuickPick(
                    [
                        { label: t('global'), value: false },
                        { label: t('workspace'), value: true }
                    ],
                    { placeHolder: t('selectScope') }
                );

                if (scope === undefined) {
                    return;
                }

                await profileManager.importFromJson(uris[0].fsPath, scope.value);
                treeProvider.refresh();
                vscode.window.showInformationMessage(t('importJsonSuccess'));
            } catch (error) {
                vscode.window.showErrorMessage(`${t('importFailed')}: ${error}`);
            }
        })
    );
}

/**
 * Generate cross-platform commands for a profile
 */
function generateCrossPlatformCommands(profile: TerminalProfile): string {
    const activeVars = profile.variables.filter(v => v.isActive);
    
    if (activeVars.length === 0) {
        return '# ' + profile.name + ': No active variables';
    }
    
    // Check if we're on Windows (PowerShell/CMD) or Unix-like (Bash/Zsh)
    const isWindows = process.platform === 'win32';
    
    const commands: string[] = [];
    commands.push('# ' + profile.name + ' - Environment Variables');
    commands.push('# Generated: ' + new Date().toISOString());
    commands.push('');
    
    for (const variable of activeVars) {
        let value = variable.value;
        
        // If it's a secretRef, we need to resolve it
        if (variable.type === 'secretRef' && value) {
            // For secret references, we'll show a placeholder since we can't expose the actual value
            value = '\\' + variable.key + '\\';
        }
        
        if (isWindows) {
            // PowerShell commands
            commands.push('$env:' + variable.key + ' = "' + value + '"');
            // Also add CMD compatible (commented)
            commands.push('# set ' + variable.key + '=' + value);
        } else {
            // Bash/Zsh commands
            commands.push('export ' + variable.key + '="' + value + '"');
        }
    }
    
    // Add both PowerShell and Bash commands for maximum compatibility
    if (isWindows) {
        commands.push('');
        commands.push('# For Bash/Linux/Mac:');
        for (const variable of activeVars) {
            let value = variable.value;
            if (variable.type === 'secretRef' && value) {
                value = '\\' + variable.key + '\\';
            }
            commands.push('export ' + variable.key + '="' + value + '"');
        }
    } else {
        commands.push('');
        commands.push('# For PowerShell:');
        for (const variable of activeVars) {
            let value = variable.value;
            if (variable.type === 'secretRef' && value) {
                value = '\\' + variable.key + '\\';
            }
            commands.push('$env:' + variable.key + ' = "' + value + '"');
        }
    }
    
    return commands.join('\n');
}
