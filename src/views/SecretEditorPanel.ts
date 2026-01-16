/**
 * SecretEditorPanel - Webview 编辑器用于密钥管理
 * 在右侧标签页中编辑密钥
 */

import * as vscode from 'vscode';
import { SecretManager } from '../services/SecretManager';
import { t, getLocale, i18n } from '../utils/i18n';

export class SecretEditorPanel {
    public static currentPanel: SecretEditorPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _secretId: string | undefined;
    private _secretManager: SecretManager;
    private _onSaveCallback: (() => void) | undefined;

    public static createOrShow(
        extensionUri: vscode.Uri,
        secretManager: SecretManager,
        secretId?: string,
        onSave?: () => void
    ) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (SecretEditorPanel.currentPanel) {
            SecretEditorPanel.currentPanel._panel.reveal(column);
            SecretEditorPanel.currentPanel.updateContent(secretId, onSave);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'secretEditor',
            secretId ? t('editSecret') : t('addSecret'),
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        SecretEditorPanel.currentPanel = new SecretEditorPanel(
            panel,
            extensionUri,
            secretManager,
            secretId,
            onSave
        );
    }

    private constructor(
        panel: vscode.WebviewPanel,
        extensionUri: vscode.Uri,
        secretManager: SecretManager,
        secretId?: string,
        onSave?: () => void
    ) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._secretManager = secretManager;
        this._secretId = secretId;
        this._onSaveCallback = onSave;

        this._update();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'save':
                        await this._saveSecret(message.id, message.name, message.description, message.value);
                        return;
                    case 'cancel':
                        this._panel.dispose();
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    public updateContent(secretId?: string, onSave?: () => void) {
        this._secretId = secretId;
        this._onSaveCallback = onSave;
        this._panel.title = secretId ? t('editSecret') : t('addSecret');
        this._update();
    }

    private async _saveSecret(
        id: string,
        name: string,
        description: string,
        value: string
    ) {
        try {
            if (!id.trim()) {
                vscode.window.showWarningMessage(t('enterSecretName'));
                return;
            }

            await this._secretManager.set(id.trim(), value, {
                name: name.trim(),
                description: description.trim(),
                createdAt: Date.now()
            });

            vscode.window.showInformationMessage(`${t('secretSaved')}: "${name}"`);

            if (this._onSaveCallback) {
                this._onSaveCallback();
            }

            this._panel.dispose();
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to save secret: ${error}`);
        }
    }

    private async _update() {
        this._panel.webview.html = await this._getHtmlForWebview();
    }

    private async _getHtmlForWebview(): Promise<string> {
        const locale = getLocale();
        const texts = i18n[locale];

        let secretId = '';
        let secretName = '';
        let secretDescription = '';
        let isEdit = false;

        if (this._secretId) {
            isEdit = true;
            const secrets = await this._secretManager.list();
            const metadata = secrets.find(s => s.id === this._secretId);
            if (metadata) {
                secretId = this._secretId;
                secretName = metadata.name;
                secretDescription = metadata.description || '';
            }
        }

        const escapeHtml = (str: string) =>
            str
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');

        return `<!DOCTYPE html>
<html lang="${locale === 'zh-cn' ? 'zh-CN' : 'en'}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${isEdit ? texts.editSecret : texts.addSecret}</title>
    <style>
        body {
            padding: 20px;
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background: var(--vscode-editor-background);
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
        }
        h2 {
            margin-top: 0;
            color: var(--vscode-foreground);
        }
        .form-group {
            margin-bottom: 20px;
        }
        label {
            display: block;
            margin-bottom: 8px;
            font-weight: bold;
            color: var(--vscode-foreground);
        }
        input[type="text"],
        input[type="password"],
        textarea {
            width: 100%;
            padding: 8px 12px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 2px;
            box-sizing: border-box;
            font-family: var(--vscode-font-family);
            font-size: 13px;
        }
        input[type="text"]:focus,
        input[type="password"]:focus,
        textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
            border-color: var(--vscode-focusBorder);
        }
        textarea {
            resize: vertical;
            min-height: 80px;
        }
        .hint {
            color: var(--vscode-descriptionForeground);
            font-size: 12px;
            margin-top: 5px;
        }
        .actions {
            margin-top: 30px;
            display: flex;
            gap: 10px;
        }
        .btn {
            padding: 8px 16px;
            border: none;
            cursor: pointer;
            border-radius: 2px;
            font-size: 13px;
            font-family: var(--vscode-font-family);
        }
        .btn-primary {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .btn-primary:hover {
            background: var(--vscode-button-hoverBackground);
        }
        .btn-secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-secondary:hover {
            background: var(--vscode-button-secondaryHoverBackground);
        }
        .secret-info {
            background: var(--vscode-textBlockQuote-background);
            border-left: 4px solid var(--vscode-textBlockQuote-border);
            padding: 12px;
            margin-bottom: 20px;
            border-radius: 2px;
        }
        .secret-info p {
            margin: 0;
            color: var(--vscode-descriptionForeground);
            font-size: 13px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h2>${isEdit ? texts.editSecret : texts.addSecret}</h2>
        
        <div class="secret-info">
            <p>🔒 ${texts.secretValue} ${texts.enterSecretValue}</p>
        </div>

        <div class="form-group">
            <label for="secret-id">${texts.secretName} ID</label>
            <input type="text" id="secret-id" value="${escapeHtml(secretId)}" 
                   placeholder="e.g., github-token" ${isEdit ? 'readonly' : ''}>
            <div class="hint">${isEdit ? 'ID cannot be changed' : 'Use lowercase letters, numbers, and hyphens'}</div>
        </div>

        <div class="form-group">
            <label for="secret-name">${texts.secretName}</label>
            <input type="text" id="secret-name" value="${escapeHtml(secretName)}" 
                   placeholder="${texts.enterSecretName}">
            <div class="hint">Display name for this secret</div>
        </div>

        <div class="form-group">
            <label for="secret-desc">${texts.secretDesc}</label>
            <textarea id="secret-desc" placeholder="${texts.enterSecretDesc}">${escapeHtml(secretDescription)}</textarea>
            <div class="hint">Optional description</div>
        </div>

        <div class="form-group">
            <label for="secret-value">${texts.secretValue}</label>
            <input type="password" id="secret-value" placeholder="${texts.enterSecretValue}">
            <div class="hint">⚠️ ${isEdit ? 'Leave blank to keep existing value' : 'This value will be encrypted and stored securely'}</div>
        </div>

        <div class="actions">
            <button class="btn btn-primary" onclick="save()">${texts.save}</button>
            <button class="btn btn-secondary" onclick="cancel()">${texts.cancel}</button>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();

        function save() {
            const id = document.getElementById('secret-id').value.trim();
            const name = document.getElementById('secret-name').value.trim();
            const description = document.getElementById('secret-desc').value.trim();
            const value = document.getElementById('secret-value').value;

            if (!id) {
                alert('${texts.enterSecretName}');
                return;
            }

            if (!name) {
                alert('Please enter a display name');
                return;
            }

            ${isEdit ? `
            if (!value) {
                alert('Please enter the secret value');
                return;
            }
            ` : `
            if (!value) {
                alert('Please enter the secret value');
                return;
            }
            `}

            vscode.postMessage({
                command: 'save',
                id,
                name,
                description,
                value
            });
        }

        function cancel() {
            vscode.postMessage({ command: 'cancel' });
        }
    </script>
</body>
</html>`;
    }

    public dispose() {
        SecretEditorPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const disposable = this._disposables.pop();
            if (disposable) {
                disposable.dispose();
            }
        }
    }
}
