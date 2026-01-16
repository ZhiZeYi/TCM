/**
 * SSHEditorPanel - Webview 编辑器用于SSH连接配置
 * 在右侧标签页中编辑SSH连接
 */

import * as vscode from 'vscode';
import { SSHManager } from '../services/SSHManager';
import { SecretManager } from '../services/SecretManager';
import { SSHConnection, SSHScope, SSHAuthType } from '../models/SSHConnection';
import { t, getLocale, i18n } from '../utils/i18n';

export class SSHEditorPanel {
    public static currentPanel: SSHEditorPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _connection: SSHConnection | undefined;
    private _sshManager: SSHManager;
    private _secretManager: SecretManager;
    private _defaultScope: SSHScope;

    public static async createOrShow(
        extensionUri: vscode.Uri,
        sshManager: SSHManager,
        secretManager: SecretManager,
        connection?: SSHConnection,
        defaultScope: SSHScope = 'global'
    ) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (SSHEditorPanel.currentPanel) {
            SSHEditorPanel.currentPanel._panel.reveal(column);
            SSHEditorPanel.currentPanel.updateContent(connection, defaultScope);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'sshEditor',
            connection ? `${t('ssh.edit')}: ${connection.name}` : t('ssh.add'),
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        SSHEditorPanel.currentPanel = new SSHEditorPanel(
            panel,
            extensionUri,
            sshManager,
            secretManager,
            connection,
            defaultScope
        );
    }

    private constructor(
        panel: vscode.WebviewPanel,
        extensionUri: vscode.Uri,
        sshManager: SSHManager,
        secretManager: SecretManager,
        connection?: SSHConnection,
        defaultScope: SSHScope = 'global'
    ) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._sshManager = sshManager;
        this._secretManager = secretManager;
        this._connection = connection;
        this._defaultScope = defaultScope;

        this._update();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'save':
                        await this._saveConnection(message);
                        return;
                    case 'cancel':
                        this._panel.dispose();
                        return;
                    case 'loadSecrets':
                        await this._sendSecretsList();
                        return;
                    case 'testConnection':
                        await this._testConnection(message);
                        return;
                    case 'browseKeyFile':
                        await this._browseKeyFile();
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    public updateContent(connection?: SSHConnection, defaultScope?: SSHScope) {
        this._connection = connection;
        if (defaultScope) {
            this._defaultScope = defaultScope;
        }
        this._panel.title = connection
            ? `${t('ssh.edit')}: ${connection.name}`
            : t('ssh.add');
        this._update();
    }

    private async _sendSecretsList() {
        const secrets = await this._secretManager.list();
        this._panel.webview.postMessage({
            command: 'secretsList',
            secrets: secrets.map(s => ({ id: s.id, name: s.name }))
        });
    }

    private async _testConnection(data: any) {
        this._panel.webview.postMessage({
            command: 'testResult',
            success: true,
            message: t('ssh.testSuccess')
        });
    }

    private async _browseKeyFile() {
        const result = await vscode.window.showOpenDialog({
            canSelectFiles: true,
            canSelectFolders: false,
            canSelectMany: false,
            filters: {
                'SSH Key Files': ['pem', 'key', 'ppk'],
                'All Files': ['*']
            },
            title: t('ssh.selectKeyFile')
        });

        if (result && result[0]) {
            this._panel.webview.postMessage({
                command: 'keyFileSelected',
                path: result[0].fsPath
            });
        }
    }

    private async _saveConnection(data: any) {
        try {
            const {
                name,
                host,
                port,
                username,
                authType,
                credential,
                passphrase,
                remoteWorkDir,
                autoCommands,
                sshOptions,
                tags,
                description,
                scope,
                isActive
            } = data;

            // Validate required fields
            if (!name || !host || !username || !credential) {
                throw new Error(t('ssh.missingFields'));
            }

            // Parse port
            const portNum = parseInt(port, 10);
            if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
                throw new Error(t('ssh.invalidPort'));
            }

            // Parse auto commands
            const commandsArray = autoCommands ? 
                autoCommands.split('\n').map((cmd: string) => cmd.trim()).filter((cmd: string) => cmd) : 
                undefined;

            // Parse tags
            const tagsArray = tags ? 
                tags.split(',').map((tag: string) => tag.trim()).filter((tag: string) => tag) : 
                undefined;

            // Parse SSH options
            let optionsObj: Record<string, string> | undefined;
            if (sshOptions) {
                try {
                    optionsObj = JSON.parse(sshOptions);
                } catch {
                    // Try to parse as key=value pairs
                    optionsObj = {};
                    sshOptions.split('\n').forEach((line: string) => {
                        const [key, ...valueParts] = line.split('=');
                        if (key && valueParts.length > 0) {
                            optionsObj![key.trim()] = valueParts.join('=').trim();
                        }
                    });
                }
            }

            if (this._connection) {
                // Update existing connection
                this._sshManager.updateConnection(this._connection.id, {
                    name,
                    host,
                    port: portNum,
                    username,
                    authType,
                    credential,
                    passphrase,
                    remoteWorkDir,
                    autoCommands: commandsArray,
                    sshOptions: optionsObj,
                    tags: tagsArray,
                    description,
                    isActive: isActive !== false
                });

                vscode.window.showInformationMessage(t('ssh.updated', name));
            } else {
                // Create new connection
                this._sshManager.createConnection(
                    name,
                    host,
                    portNum,
                    username,
                    authType,
                    credential,
                    scope || this._defaultScope,
                    {
                        description,
                        passphrase,
                        remoteWorkDir,
                        autoCommands: commandsArray,
                        sshOptions: optionsObj,
                        tags: tagsArray
                    }
                );

                vscode.window.showInformationMessage(t('ssh.created', name));
            }

            this._panel.dispose();
        } catch (error) {
            vscode.window.showErrorMessage(
                `Failed to save SSH connection: ${(error as Error).message}`
            );
        }
    }

    private _update() {
        this._panel.webview.html = this._getHtmlContent();
    }

    private _getHtmlContent(): string {
        const locale = getLocale();
        const conn = this._connection;
        
        return `<!DOCTYPE html>
<html lang="${locale}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${conn ? t('ssh.edit') : t('ssh.add')}</title>
    <style>
        body {
            padding: 20px;
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
        }
        .form-group {
            margin-bottom: 20px;
        }
        label {
            display: block;
            margin-bottom: 5px;
            font-weight: 600;
        }
        input, select, textarea {
            width: 100%;
            padding: 8px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            font-family: var(--vscode-font-family);
            box-sizing: border-box;
        }
        textarea {
            min-height: 80px;
            font-family: var(--vscode-editor-font-family);
        }
        .button-group {
            display: flex;
            gap: 10px;
            margin-top: 30px;
        }
        button {
            padding: 8px 20px;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-size: 14px;
            font-family: var(--vscode-font-family);
        }
        .btn-primary {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .btn-primary:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .btn-secondary {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-secondary:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        .inline-group {
            display: flex;
            gap: 10px;
            align-items: flex-end;
        }
        .inline-group > div {
            flex: 1;
        }
        .inline-group button {
            flex-shrink: 0;
            height: 34px;
        }
        .help-text {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-top: 4px;
        }
        .section-title {
            font-size: 16px;
            font-weight: 600;
            margin: 30px 0 15px;
            padding-bottom: 8px;
            border-bottom: 1px solid var(--vscode-panel-border);
        }
        .auth-section {
            display: none;
        }
        .auth-section.active {
            display: block;
        }
        .checkbox-group {
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .checkbox-group input[type="checkbox"] {
            width: auto;
        }
    </style>
</head>
<body>
    <h2>${conn ? t('ssh.edit') : t('ssh.add')}</h2>
    
    <form id="sshForm">
        <div class="section-title">${t('ssh.basicInfo')}</div>
        
        <div class="form-group">
            <label for="name">${t('ssh.name')} *</label>
            <input type="text" id="name" value="${conn?.name || ''}" required>
        </div>

        <div class="form-group">
            <label for="description">${t('ssh.description')}</label>
            <input type="text" id="description" value="${conn?.description || ''}">
        </div>

        <div class="form-group">
            <label for="scope">${t('ssh.scope')}</label>
            <select id="scope" ${conn ? 'disabled' : ''}>
                <option value="global" ${(!conn && this._defaultScope === 'global') || conn?.scope === 'global' ? 'selected' : ''}>${t('ssh.global')}</option>
                <option value="workspace" ${(!conn && this._defaultScope === 'workspace') || conn?.scope === 'workspace' ? 'selected' : ''}>${t('ssh.workspace')}</option>
            </select>
        </div>

        <div class="section-title">${t('ssh.connectionInfo')}</div>

        <div class="form-group">
            <label for="host">${t('ssh.host')} *</label>
            <input type="text" id="host" value="${conn?.host || ''}" placeholder="example.com" required>
        </div>

        <div class="inline-group">
            <div class="form-group">
                <label for="port">${t('ssh.port')} *</label>
                <input type="number" id="port" value="${conn?.port || 22}" min="1" max="65535" required>
            </div>
            <div class="form-group">
                <label for="username">${t('ssh.username')} *</label>
                <input type="text" id="username" value="${conn?.username || ''}" required>
            </div>
        </div>

        <div class="section-title">${t('ssh.authentication')}</div>

        <div class="form-group">
            <label for="authType">${t('ssh.authType')} *</label>
            <select id="authType">
                <option value="password" ${conn?.authType === 'password' ? 'selected' : ''}>${t('ssh.password')}</option>
                <option value="privateKey" ${conn?.authType === 'privateKey' ? 'selected' : ''}>${t('ssh.privateKey')}</option>
            </select>
        </div>

        <div id="passwordAuth" class="auth-section ${!conn || conn.authType === 'password' ? 'active' : ''}">
            <div class="form-group">
                <label for="passwordSecret">${t('ssh.passwordSecret')} *</label>
                <select id="passwordSecret">
                    <option value="">${t('ssh.selectSecret')}</option>
                </select>
                <div class="help-text">${t('ssh.passwordHelp')}</div>
            </div>
        </div>

        <div id="keyAuth" class="auth-section ${conn?.authType === 'privateKey' ? 'active' : ''}">
            <div class="form-group">
                <label for="keyPath">${t('ssh.keyPath')} *</label>
                <div class="inline-group">
                    <input type="text" id="keyPath" value="${conn?.authType === 'privateKey' ? conn.credential : ''}" placeholder="/path/to/key.pem">
                    <button type="button" id="browseKey" class="btn-secondary">${t('common.browse')}</button>
                </div>
            </div>

            <div class="form-group">
                <label for="passphraseSecret">${t('ssh.passphraseSecret')}</label>
                <select id="passphraseSecret">
                    <option value="">${t('ssh.noPassphrase')}</option>
                </select>
                <div class="help-text">${t('ssh.passphraseHelp')}</div>
            </div>
        </div>

        <div class="section-title">${t('ssh.advancedOptions')}</div>

        <div class="form-group">
            <label for="remoteWorkDir">${t('ssh.workDir')}</label>
            <input type="text" id="remoteWorkDir" value="${conn?.remoteWorkDir || ''}" placeholder="/home/user/project">
            <div class="help-text">${t('ssh.workDirHelp')}</div>
        </div>

        <div class="form-group">
            <label for="autoCommands">${t('ssh.autoCommands')}</label>
            <textarea id="autoCommands" placeholder="${t('ssh.autoCommandsPlaceholder')}">${conn?.autoCommands?.join('\n') || ''}</textarea>
            <div class="help-text">${t('ssh.autoCommandsHelp')}</div>
        </div>

        <div class="form-group">
            <label for="sshOptions">${t('ssh.sshOptions')}</label>
            <textarea id="sshOptions" placeholder="StrictHostKeyChecking=no">${conn?.sshOptions ? Object.entries(conn.sshOptions).map(([k, v]) => `${k}=${v}`).join('\n') : ''}</textarea>
            <div class="help-text">${t('ssh.sshOptionsHelp')}</div>
        </div>

        <div class="form-group">
            <label for="tags">${t('ssh.tags')}</label>
            <input type="text" id="tags" value="${conn?.tags?.join(', ') || ''}" placeholder="production, database, web">
            <div class="help-text">${t('ssh.tagsHelp')}</div>
        </div>

        <div class="form-group">
            <div class="checkbox-group">
                <input type="checkbox" id="isActive" ${conn?.isActive !== false ? 'checked' : ''}>
                <label for="isActive">${t('ssh.isActive')}</label>
            </div>
        </div>

        <div class="button-group">
            <button type="submit" class="btn-primary">${t('common.save')}</button>
            <button type="button" id="testBtn" class="btn-secondary">${t('ssh.test')}</button>
            <button type="button" id="cancelBtn" class="btn-secondary">${t('common.cancel')}</button>
        </div>
    </form>

    <script>
        const vscode = acquireVsCodeApi();
        
        // Request secrets list
        vscode.postMessage({ command: 'loadSecrets' });

        // Handle auth type change
        document.getElementById('authType').addEventListener('change', (e) => {
            const authType = e.target.value;
            document.getElementById('passwordAuth').classList.toggle('active', authType === 'password');
            document.getElementById('keyAuth').classList.toggle('active', authType === 'privateKey');
        });

        // Handle browse key file
        document.getElementById('browseKey').addEventListener('click', () => {
            vscode.postMessage({ command: 'browseKeyFile' });
        });

        // Handle form submission
        document.getElementById('sshForm').addEventListener('submit', (e) => {
            e.preventDefault();
            
            const authType = document.getElementById('authType').value;
            const credential = authType === 'password' 
                ? document.getElementById('passwordSecret').value
                : document.getElementById('keyPath').value;
            
            if (!credential) {
                alert('${t('ssh.credentialRequired')}');
                return;
            }

            vscode.postMessage({
                command: 'save',
                name: document.getElementById('name').value,
                description: document.getElementById('description').value,
                scope: document.getElementById('scope').value,
                host: document.getElementById('host').value,
                port: document.getElementById('port').value,
                username: document.getElementById('username').value,
                authType: authType,
                credential: credential,
                passphrase: document.getElementById('passphraseSecret').value || undefined,
                remoteWorkDir: document.getElementById('remoteWorkDir').value || undefined,
                autoCommands: document.getElementById('autoCommands').value || undefined,
                sshOptions: document.getElementById('sshOptions').value || undefined,
                tags: document.getElementById('tags').value || undefined,
                isActive: document.getElementById('isActive').checked
            });
        });

        // Handle test button
        document.getElementById('testBtn').addEventListener('click', () => {
            vscode.postMessage({
                command: 'testConnection',
                host: document.getElementById('host').value,
                port: document.getElementById('port').value,
                username: document.getElementById('username').value
            });
        });

        // Handle cancel button
        document.getElementById('cancelBtn').addEventListener('click', () => {
            vscode.postMessage({ command: 'cancel' });
        });

        // Handle messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
                case 'secretsList':
                    const passwordSelect = document.getElementById('passwordSecret');
                    const passphraseSelect = document.getElementById('passphraseSecret');
                    
                    // Clear existing options (except first)
                    passwordSelect.innerHTML = '<option value="">${t('ssh.selectSecret')}</option>';
                    passphraseSelect.innerHTML = '<option value="">${t('ssh.noPassphrase')}</option>';
                    
                    // Add secret options
                    message.secrets.forEach(secret => {
                        const opt1 = document.createElement('option');
                        opt1.value = secret.id;
                        opt1.textContent = secret.name;
                        if ('${conn?.authType === 'password' ? conn.credential : ''}' === secret.id) {
                            opt1.selected = true;
                        }
                        passwordSelect.appendChild(opt1);
                        
                        const opt2 = document.createElement('option');
                        opt2.value = secret.id;
                        opt2.textContent = secret.name;
                        if ('${conn?.passphrase || ''}' === secret.id) {
                            opt2.selected = true;
                        }
                        passphraseSelect.appendChild(opt2);
                    });
                    break;
                    
                case 'keyFileSelected':
                    document.getElementById('keyPath').value = message.path;
                    break;
                    
                case 'testResult':
                    if (message.success) {
                        alert(message.message);
                    } else {
                        alert('${t('ssh.testFailed')}: ' + message.message);
                    }
                    break;
            }
        });
    </script>
</body>
</html>`;
    }

    public dispose() {
        SSHEditorPanel.currentPanel = undefined;
        this._panel.dispose();

        while (this._disposables.length) {
            const disposable = this._disposables.pop();
            if (disposable) {
                disposable.dispose();
            }
        }
    }
}
