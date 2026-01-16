/**
 * Terminal Context Manager - Main Extension Entry
 * 
 * 主要功能：
 * 1. 环境变量配置管理（Profile管理）
 * 2. 密钥安全存储（SecretStorage 集成）
 * 3. 密钥管理 UI
 * 4. SSH 连接管理
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import { SecretManager } from './services/SecretManager';
import { TerminalLauncher } from './services/TerminalLauncher';
import { ProfileManager } from './services/ProfileManager';
import { TemplateService } from './services/TemplateService';
import { SSHManager } from './services/SSHManager';
import { SecretTreeProvider, registerSecretCommands } from './views/SecretTreeView';
import { ProfileTreeProvider, registerProfileCommands } from './views/ProfileTreeView';
import { SSHTreeProvider, registerSSHCommands } from './views/SSHTreeView';

export function activate(context: vscode.ExtensionContext) {
    console.log('Terminal Context Manager is now active!');
    const storageUri = context.globalStorageUri;
    if (!fs.existsSync(storageUri.fsPath)) {
        fs.mkdirSync(storageUri.fsPath, { recursive: true });
    }

    // Initialize services
    const secretManager = new SecretManager(context.secrets, context);
    const terminalLauncher = new TerminalLauncher(secretManager);
    const profileManager = new ProfileManager(storageUri.fsPath, vscode.workspace.workspaceFolders || []);
    const sshManager = new SSHManager(storageUri.fsPath, vscode.workspace.workspaceFolders || []);
    
    // Initialize template service and inject into profile manager
    const templateService = new TemplateService(context);
    profileManager.setTemplateService(templateService);

    // Register tree views
    const secretTreeProvider = new SecretTreeProvider(secretManager);
    const profileTreeProvider = new ProfileTreeProvider(profileManager);
    const sshTreeProvider = new SSHTreeProvider(sshManager);
    
    vscode.window.registerTreeDataProvider('secretsView', secretTreeProvider);
    vscode.window.registerTreeDataProvider('profilesView', profileTreeProvider);
    vscode.window.registerTreeDataProvider('sshView', sshTreeProvider);

    // Register commands
    registerSecretCommands(context, secretManager, secretTreeProvider);
    registerProfileCommands(context, profileManager, profileTreeProvider, terminalLauncher, secretManager, templateService);
    registerSSHCommands(context, sshManager, sshTreeProvider, secretManager);

    console.log('All commands registered successfully');
}

export function deactivate() {
    console.log('Terminal Context Manager deactivated');
}
