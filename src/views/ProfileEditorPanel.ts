/**
 * ProfileEditorPanel - Webview 编辑器用于配置管理
 * 在右侧标签页中编辑配置
 */

import * as vscode from 'vscode';
import { ProfileManager } from '../services/ProfileManager';
import { SecretManager } from '../services/SecretManager';
import { TemplateService } from '../services/TemplateService';
import { TerminalProfile, EnvVarItem } from '../models/Profile';
import { t, getLocale, i18n } from '../utils/i18n';

export class ProfileEditorPanel {
    public static currentPanel: ProfileEditorPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _profile: TerminalProfile | undefined;
    private _profileManager: ProfileManager;
    private _secretManager: SecretManager;
    private _templateService: TemplateService | undefined;
    private _onSaveCallback: (() => void) | undefined;

    public static createOrShow(
        extensionUri: vscode.Uri,
        profileManager: ProfileManager,
        secretManager: SecretManager,
        profile?: TerminalProfile,
        onSave?: () => void,
        templateService?: TemplateService
    ) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (ProfileEditorPanel.currentPanel) {
            ProfileEditorPanel.currentPanel._panel.reveal(column);
            ProfileEditorPanel.currentPanel.updateContent(profile, onSave);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'profileEditor',
            profile ? `${t('editProfile')}: ${profile.name}` : t('addProfile'),
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        ProfileEditorPanel.currentPanel = new ProfileEditorPanel(
            panel,
            extensionUri,
            profileManager,
            secretManager,
            profile,
            onSave,
            templateService
        );
    }

    private constructor(
        panel: vscode.WebviewPanel,
        extensionUri: vscode.Uri,
        profileManager: ProfileManager,
        secretManager: SecretManager,
        profile?: TerminalProfile,
        onSave?: () => void,
        templateService?: TemplateService
    ) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._profileManager = profileManager;
        this._secretManager = secretManager;
        this._templateService = templateService;
        this._profile = profile;
        this._onSaveCallback = onSave;

        this._update();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'save':
                        await this._saveProfile(message);
                        return;
                    case 'cancel':
                        this._panel.dispose();
                        return;
                    case 'loadSecrets':
                        await this._sendSecretsList();
                        return;
                    case 'searchEnvVars':
                        await this._searchEnvVars(message.keyword);
                        return;
                    case 'importEnvFile':
                        await this._importEnvFile();
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    public updateContent(profile?: TerminalProfile, onSave?: () => void) {
        this._profile = profile;
        this._onSaveCallback = onSave;
        this._panel.title = profile
            ? `${t('editProfile')}: ${profile.name}`
            : t('addProfile');
        this._update();
    }

    private async _sendSecretsList() {
        const secrets = await this._secretManager.list();
        this._panel.webview.postMessage({
            command: 'secretsList',
            secrets: secrets.map(s => ({ id: s.id, name: s.name }))
        });
    }

    private async _searchEnvVars(keyword: string) {
        try {
            let results;
            if (this._templateService) {
                // 优先使用远程字典
                results = await this._templateService.searchEnvVars(keyword);
            } else {
                // 回退到本地字典
                const { searchEnvVars } = await import('../config/commonEnvVars.js');
                results = searchEnvVars(keyword);
            }
            this._panel.webview.postMessage({
                command: 'searchResults',
                results
            });
        } catch (error) {
            console.warn('[ProfileEditorPanel] Search env vars failed:', error);
            // 回退到本地
            const { searchEnvVars } = await import('../config/commonEnvVars.js');
            this._panel.webview.postMessage({
                command: 'searchResults',
                results: searchEnvVars(keyword)
            });
        }
    }

    private async _importEnvFile() {
        const fileUri = await vscode.window.showOpenDialog({
            canSelectFiles: true,
            canSelectFolders: false,
            canSelectMany: false,
            filters: {
                'Environment Files': ['env'],
                'All Files': ['*']
            },
            title: t('selectEnvFile')
        });

        if (!fileUri || fileUri.length === 0) {
            return;
        }

        try {
            const fs = require('fs');
            const content = fs.readFileSync(fileUri[0].fsPath, 'utf-8');
            const variables: EnvVarItem[] = [];

            // Parse .env format (KEY=value, one per line)
            const lines = content.split('\n');
            for (const line of lines) {
                const trimmed = line.trim();
                // Skip empty lines and comments
                if (!trimmed || trimmed.startsWith('#')) {
                    continue;
                }

                const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
                if (match) {
                    const [, key, value] = match;
                    // Remove quotes if present
                    const cleanValue = value.replace(/^["']|["']$/g, '');
                    variables.push({
                        key,
                        value: cleanValue,
                        type: 'literal',
                        mode: 'override',
                        isActive: true
                    });
                }
            }

            if (variables.length === 0) {
                vscode.window.showWarningMessage(t('noVariablesFound') || 'No variables found in the file');
                return;
            }

            // Send to webview
            this._panel.webview.postMessage({
                command: 'envFileLoaded',
                variables: variables.map(v => ({
                    key: v.key,
                    value: v.value,
                    type: v.type,
                    mode: v.mode,
                    isActive: v.isActive
                }))
            });

            vscode.window.showInformationMessage(t('importSuccess') + ` (${variables.length} variables)`);
        } catch (error) {
            vscode.window.showErrorMessage(`${t('importFailed')}: ${error}`);
        }
    }

    private async _saveProfile(data: any) {
        try {
            const { name, description, scope, icon, color, variables, autoRunCommand } = data;

            if (!name.trim()) {
                vscode.window.showWarningMessage(t('enterName'));
                return;
            }

            const envVars: EnvVarItem[] = variables.map((v: any) => ({
                key: v.key.trim(),
                value: v.value.trim(),
                type: v.type,
                mode: v.mode || 'override',
                isActive: v.isActive !== false,
                description: v.description
            }));

            if (this._profile) {
                // Update existing profile
                this._profileManager.updateProfile(this._profile.id, {
                    name: name.trim(),
                    description: description.trim(),
                    icon: icon || undefined,
                    color: color || undefined,
                    variables: envVars,
                    autoRun: autoRunCommand ? { command: autoRunCommand } : undefined
                });
                vscode.window.showInformationMessage(`${t('profileCreated')}: "${name}"`);
            } else {
                // Create new profile
                this._profileManager.createProfile(
                    name.trim(),
                    description.trim(),
                    envVars,
                    scope === 'workspace'
                );
                vscode.window.showInformationMessage(`${t('profileCreated')}: "${name}"`);
            }

            if (this._onSaveCallback) {
                this._onSaveCallback();
            }

            this._panel.dispose();
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to save profile: ${error}`);
        }
    }

    private _update() {
        this._panel.webview.html = this._getHtmlForWebview();
    }

    private _getHtmlForWebview(): string {
        const locale = getLocale();
        const texts = i18n[locale];

        const isEdit = !!this._profile;
        const profile = this._profile;

        const name = profile?.name || '';
        const description = profile?.description || '';
        const scope = profile?.scope || 'global';
        const icon = profile?.icon || '';
        const color = profile?.color || '';
        const autoRunCommand = profile?.autoRun?.command || '';
        const variables = profile?.variables || [];

        const escapeHtml = (str: string) =>
            str
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');

        const escapeJs = (str: string) =>
            str
                .replace(/\\/g, '\\\\')
                .replace(/'/g, "\\'")
                .replace(/"/g, '\\"')
                .replace(/\n/g, '\\n');

        return `<!DOCTYPE html>
<html lang="${locale === 'zh-cn' ? 'zh-CN' : 'en'}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${isEdit ? texts.editProfile : texts.addProfile}</title>
    <link href="https://unpkg.com/@vscode/codicons/dist/codicon.css" rel="stylesheet">
    <style>
        body {
            padding: 20px;
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background: var(--vscode-editor-background);
        }
        .container {
            max-width: 900px;
            margin: 0 auto;
        }
        h2 {
            margin-top: 0;
        }
        .form-group {
            margin-bottom: 20px;
        }
        label {
            display: block;
            margin-bottom: 8px;
            font-weight: bold;
        }
        input[type="text"],
        textarea,
        select {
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
        input:focus, textarea:focus, select:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        textarea {
            resize: vertical;
            min-height: 60px;
        }
        .hint {
            color: var(--vscode-descriptionForeground);
            font-size: 12px;
            margin-top: 5px;
        }
        .section-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
        }
        .section-header h3 {
            margin: 0;
        }
        .variables-section {
            margin-top: 30px;
        }
        .variable-row {
            display: grid;
            grid-template-columns: 200px 1fr 120px 100px 60px 60px;
            gap: 10px;
            margin-bottom: 10px;
            align-items: center;
        }
        .variable-row input,
        .variable-row select {
            width: 100%;
        }
        .variable-row label {
            margin: 0;
            white-space: nowrap;
        }
        .variable-row button {
            width: 100%;
        }
        .btn {
            padding: 8px 16px;
            border: none;
            cursor: pointer;
            border-radius: 2px;
            font-size: 13px;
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
        .btn-danger {
            background: #d32f2f;
            color: white;
        }
        .btn-danger:hover {
            background: #b71c1c;
        }
        .btn-small {
            padding: 4px 8px;
            font-size: 12px;
            min-width: 50px;
            text-align: center;
        }
        .actions {
            margin-top: 30px;
            display: flex;
            gap: 10px;
        }
        .add-var-btn {
            margin-top: 10px;
        }
        .modal { display: none; position: fixed; top: 0; left: 0; right: 0; bottom: 0; 
            background: rgba(0,0,0,0.5); z-index: 2000; align-items: center; justify-content: center; }
        .modal.show { display: flex; }
        .modal-content { background: var(--vscode-editor-background); border: 1px solid var(--vscode-panel-border);
            border-radius: 6px; width: 600px; max-width: 90%; max-height: 80%; display: flex; flex-direction: column;
            box-shadow: 0 8px 32px rgba(0,0,0,0.4); }
        .modal-header { padding: 16px 20px; border-bottom: 1px solid var(--vscode-panel-border); 
            display: flex; justify-content: space-between; align-items: center; }
        .modal-header h3 { margin: 0; font-size: 1.1em; }
        .modal-close { background: none; border: none; color: var(--vscode-foreground); 
            font-size: 24px; cursor: pointer; padding: 0; width: 30px; height: 30px; }
        .modal-close:hover { background: var(--vscode-toolbar-hoverBackground); border-radius: 4px; }
        .modal-body { padding: 20px; overflow-y: auto; flex: 1; }
        .modal-search { width: 100%; margin-bottom: 16px; padding: 10px; font-size: 1em; }
        .modal-categories { display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
        .category-tag { padding: 6px 12px; border-radius: 16px; cursor: pointer; font-size: 0.9em;
            background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground);
            border: 1px solid transparent; }
        .category-tag:hover { background: var(--vscode-button-secondaryHoverBackground); }
        .category-tag.active { background: var(--vscode-button-background); color: var(--vscode-button-foreground);
            border-color: var(--vscode-focusBorder); }
        .env-list { max-height: 400px; overflow-y: auto; }
        .env-item { padding: 12px; margin-bottom: 8px; background: var(--vscode-list-inactiveSelectionBackground);
            border-radius: 4px; cursor: pointer; border: 1px solid transparent; }
        .env-item:hover { background: var(--vscode-list-hoverBackground); border-color: var(--vscode-focusBorder); }
        .env-item-key { font-weight: bold; color: var(--vscode-symbolIcon-variableForeground); margin-bottom: 6px; font-size: 1.05em; }
        .env-item-desc { color: var(--vscode-descriptionForeground); font-size: 0.9em; margin-bottom: 6px; }
        .env-item-example { font-family: var(--vscode-editor-font-family); background: var(--vscode-textCodeBlock-background);
            padding: 4px 8px; border-radius: 3px; font-size: 0.85em; color: var(--vscode-textPreformat-foreground); }
        .env-item-category { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 0.75em;
            background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); margin-top: 6px; }
        .no-results { text-align: center; color: var(--vscode-descriptionForeground); padding: 40px; }
        .row-2col {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
        }
        .row-3col {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 15px;
        }
        .section-header {
            border-bottom: 1px solid var(--vscode-panel-border);
            padding-bottom: 8px;
            margin-bottom: 15px;
            margin-top: 25px;
        }
        .icon-input-wrapper {
            display: flex;
            gap: 8px;
        }
        .icon-input-wrapper input {
            flex: 1;
        }
        .icon-picker-btn {
            padding: 8px 12px;
            font-size: 14px;
        }
        .icon-picker {
            display: none;
            position: absolute;
            background: var(--vscode-editor-background);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            padding: 10px;
            margin-top: 5px;
            z-index: 1000;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        }
        .icon-picker.show {
            display: block;
        }
        .icon-grid {
            display: grid;
            grid-template-columns: repeat(8, 1fr);
            gap: 4px;
            max-width: 320px;
            max-height: 300px;
            overflow-y: auto;
        }
        .icon-item {
            font-size: 16px;
            padding: 8px;
            text-align: center;
            cursor: pointer;
            border-radius: 4px;
            transition: background 0.15s;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .icon-item:hover {
            background: var(--vscode-list-hoverBackground);
        }
        .icon-item .codicon {
            font-size: 16px;
        }
        .form-group {
            position: relative;
        }
    </style>
</head>
<body>
    <div class="container">
        <h2>${isEdit ? texts.editProfile : texts.addProfile}</h2>

        <div class="form-group">
            <label for="profile-name">${texts.configName}</label>
            <input type="text" id="profile-name" value="${escapeHtml(name)}" 
                   placeholder="${texts.enterName}">
        </div>

        <div class="form-group">
            <label for="profile-desc">${texts.configDesc}</label>
            <textarea id="profile-desc" placeholder="${texts.enterDesc}">${escapeHtml(description)}</textarea>
        </div>

        <div class="row-3col">
            <div class="form-group">
                <label for="profile-scope">${texts.scope}</label>
                <select id="profile-scope" ${isEdit ? 'disabled' : ''}>
                    <option value="global" ${scope === 'global' ? 'selected' : ''}>${texts.global}</option>
                    <option value="workspace" ${scope === 'workspace' ? 'selected' : ''}>${texts.workspace}</option>
                </select>
                <div class="hint">${isEdit ? 'Cannot change scope after creation' : 'Choose where to store this profile'}</div>
            </div>

            <div class="form-group">
                <label for="profile-icon">Terminal Icon</label>
                <div class="icon-input-wrapper">
                    <input type="text" id="profile-icon" value="${escapeHtml(icon)}" 
                           placeholder="e.g., rocket, bug, terminal">
                    <button type="button" class="btn btn-secondary icon-picker-btn" onclick="toggleIconPicker()">$(symbol-misc)</button>
                </div>
                <div class="hint">Codicon name (optional) - <a href="https://microsoft.github.io/vscode-codicons/dist/codicon.html" target="_blank">View all icons</a></div>
                <div class="icon-picker" id="icon-picker">
                    <div class="icon-grid">
                        ${this._getCodiconList().map(c => `<span class="icon-item" onclick="selectIcon('${c.id}')" title="${c.label}"><span class="codicon codicon-${c.id}"></span></span>`).join('')}
                    </div>
                </div>
            </div>

            <div class="form-group">
                <label for="profile-color">Terminal Color</label>
                <select id="profile-color">
                    <option value="" ${!color ? 'selected' : ''}>Default</option>
                    <option value="terminal.ansiRed" ${color === 'terminal.ansiRed' ? 'selected' : ''}>🔴 Red</option>
                    <option value="terminal.ansiGreen" ${color === 'terminal.ansiGreen' ? 'selected' : ''}>🟢 Green</option>
                    <option value="terminal.ansiYellow" ${color === 'terminal.ansiYellow' ? 'selected' : ''}>🟡 Yellow</option>
                    <option value="terminal.ansiBlue" ${color === 'terminal.ansiBlue' ? 'selected' : ''}>🔵 Blue</option>
                    <option value="terminal.ansiMagenta" ${color === 'terminal.ansiMagenta' ? 'selected' : ''}>🟣 Magenta</option>
                    <option value="terminal.ansiCyan" ${color === 'terminal.ansiCyan' ? 'selected' : ''}>🩵 Cyan</option>
                    <option value="terminal.ansiWhite" ${color === 'terminal.ansiWhite' ? 'selected' : ''}>⚪ White</option>
                </select>
                <div class="hint">Color of the terminal tab (optional)</div>
            </div>
        </div>

        <div class="form-group">
            <label for="profile-autorun">Auto-Run Command</label>
            <textarea id="profile-autorun" rows="3" placeholder="e.g., npm start&#10;echo Hello&#10;cd /workspace">${escapeHtml(autoRunCommand)}</textarea>
            <div class="hint">Commands to run after terminal creation (one per line or separated by ; or &&)</div>
        </div>

        <div class="section-header">
            <h3>${texts.variables}</h3>
            <button class="btn btn-secondary" onclick="importFromEnv()" title="${texts.importFromEnvHint || '从 .env 文件导入环境变量'}">
                📁 ${texts.importFromEnv || '从 .env 导入'}
            </button>
        </div>

        <div class="variables-section">
            <div id="variables-list">
                ${variables.length > 0 ? variables.map((v, i) => `
                    <div class="variable-row" data-index="${i}">
                        <input type="text" class="var-key" placeholder="${texts.variableName}" value="${escapeHtml(v.key)}">
                        <input type="text" class="var-value" placeholder="${texts.variableValue}" value="${escapeHtml(v.value)}" data-secret-id="${v.type === 'secretRef' ? escapeHtml(v.value) : ''}">
                        <select class="var-type">
                            <option value="literal" ${v.type === 'literal' ? 'selected' : ''}>${texts.typeLiteral}</option>
                            <option value="secretRef" ${v.type === 'secretRef' ? 'selected' : ''}>${texts.typeSecretRef}</option>
                        </select>
                        <select class="var-mode" title="${texts.modeHint || '覆盖：替换原值；前置：新值在前；追加：新值在后'}">
                            <option value="override" ${(v.mode || 'override') === 'override' ? 'selected' : ''}>${texts.modeOverride || '覆盖'}</option>
                            <option value="prepend" ${v.mode === 'prepend' ? 'selected' : ''}>${texts.modePrepend || '前置'}</option>
                            <option value="append" ${v.mode === 'append' ? 'selected' : ''}>${texts.modeAppend || '追加'}</option>
                        </select>
                        <label style="display: flex; align-items: center; gap: 4px; justify-content: center;"><input type="checkbox" class="var-active" ${v.isActive !== false ? 'checked' : ''}> Active</label>
                        <button class="btn btn-danger btn-small" onclick="removeVariable(${i})">${texts.delete}</button>
                    </div>
                `).join('') : `
                    <div class="variable-row" data-index="0">
                        <input type="text" class="var-key" placeholder="${texts.variableName}">
                        <input type="text" class="var-value" placeholder="${texts.variableValue}">
                        <select class="var-type">
                            <option value="literal">${texts.typeLiteral}</option>
                            <option value="secretRef">${texts.typeSecretRef}</option>
                        </select>
                        <select class="var-mode" title="${texts.modeHint || '覆盖：替换原值；前置：新值在前；追加：新值在后'}">
                            <option value="override">${texts.modeOverride || '覆盖'}</option>
                            <option value="prepend">${texts.modePrepend || '前置'}</option>
                            <option value="append">${texts.modeAppend || '追加'}</option>
                        </select>
                        <label style="display: flex; align-items: center; gap: 4px; justify-content: center;"><input type="checkbox" class="var-active" checked> Active</label>
                        <button class="btn btn-danger btn-small" onclick="removeVariable(0)">${texts.delete}</button>
                    </div>
                `}
            </div>
            <button class="btn btn-secondary add-var-btn" onclick="showEnvVarModal()">🔍 ${texts.addVariable}</button>
            <button class="btn btn-secondary add-var-btn" onclick="addVariable()" style="margin-left: 10px;">${texts.addEmptyVariable || '+ 添加空白变量'}</button>
        </div>

        <div class="actions">
            <button class="btn btn-primary" onclick="save()">${texts.save}</button>
            <button class="btn btn-secondary" onclick="cancel()">${texts.cancel}</button>
        </div>
    </div>

    <!-- 环境变量搜索模态框 -->
    <div class="modal" id="env-modal" onclick="closeModalOnBackdrop(event)">
        <div class="modal-content" onclick="event.stopPropagation()">
            <div class="modal-header">
                <h3>${texts.searchEnvVars || '搜索常用环境变量'}</h3>
                <button class="modal-close" onclick="closeEnvVarModal()">&times;</button>
            </div>
            <div class="modal-body">
                <input type="text" id="modal-search" class="modal-search" 
                       placeholder="${texts.searchEnvVarsPlaceholder || '输入关键字搜索 (如: proxy, java, node...)'}">
                <div class="modal-categories" id="modal-categories"></div>
                <div class="env-list" id="modal-env-list"></div>
            </div>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        let varIndex = ${Math.max(variables.length, 1)};
        let secretsCache = [];
        let searchTimeout;
        let allEnvVars = [];
        let currentCategory = 'all';
        
        const modal = document.getElementById('env-modal');
        const modalSearch = document.getElementById('modal-search');
        const modalCategories = document.getElementById('modal-categories');
        const modalEnvList = document.getElementById('modal-env-list');
        const iconPicker = document.getElementById('icon-picker');
        const iconInput = document.getElementById('profile-icon');

        // Icon picker functions
        function toggleIconPicker() {
            iconPicker.classList.toggle('show');
        }
        
        function selectIcon(iconId) {
            iconInput.value = iconId;
            iconPicker.classList.remove('show');
        }
        
        // Close icon picker when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.icon-picker') && !e.target.closest('.icon-picker-btn')) {
                iconPicker.classList.remove('show');
            }
        });

        // Request secrets list on load
        vscode.postMessage({ command: 'loadSecrets' });

        // Listen for secrets list
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'secretsList') {
                secretsCache = message.secrets;
            }
            if (message.command === 'searchResults') {
                allEnvVars = message.results;
                displayModalResults(message.results);
                updateCategories(message.results);
            }
            if (message.command === 'envFileLoaded') {
                handleEnvFileLoaded(message.variables);
            }
        });

        function importFromEnv() {
            vscode.postMessage({ command: 'importEnvFile' });
        }

        function handleEnvFileLoaded(variables) {
            if (!variables || variables.length === 0) {
                return;
            }

            // 询问是替换还是追加
            const hasExisting = document.querySelectorAll('.variable-row').length > 0 &&
                                document.querySelector('.var-key').value.trim() !== '';
            
            let shouldReplace = true;
            if (hasExisting) {
                shouldReplace = confirm('${escapeJs(texts.replaceVariables || '是否替换当前所有变量？\n\n确定 = 替换所有变量\n取消 = 追加到现有变量')}');
            }

            if (shouldReplace) {
                // 清空现有变量
                const list = document.getElementById('variables-list');
                list.innerHTML = '';
                varIndex = 0;
            }

            // 添加导入的变量
            variables.forEach(v => {
                const list = document.getElementById('variables-list');
                const row = document.createElement('div');
                row.className = 'variable-row';
                row.dataset.index = varIndex;
                row.innerHTML = \`
                    <input type="text" class="var-key" placeholder="${escapeJs(texts.variableName)}" value="\${v.key}">
                    <input type="text" class="var-value" placeholder="${escapeJs(texts.variableValue)}" value="\${v.value}">
                    <select class="var-type">
                        <option value="literal" selected>${escapeJs(texts.typeLiteral)}</option>
                        <option value="secretRef">${escapeJs(texts.typeSecretRef)}</option>
                    </select>
                    <select class="var-mode" title="${escapeJs(texts.modeHint || '覆盖：替换原值；前置：新值在前；追加：新值在后')}">
                        <option value="override" \${(v.mode || 'override') === 'override' ? 'selected' : ''}>${escapeJs(texts.modeOverride || '覆盖')}</option>
                        <option value="prepend" \${v.mode === 'prepend' ? 'selected' : ''}>${escapeJs(texts.modePrepend || '前置')}</option>
                        <option value="append" \${v.mode === 'append' ? 'selected' : ''}>${escapeJs(texts.modeAppend || '追加')}</option>
                    </select>
                    <label style="display: flex; align-items: center; gap: 4px; justify-content: center;"><input type="checkbox" class="var-active" checked> Active</label>
                    <button class="btn btn-danger btn-small" onclick="removeVariable(\${varIndex})">${escapeJs(texts.delete)}</button>
                \`;
                list.appendChild(row);
                varIndex++;
            });
        }

        // Handle variable type change
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('var-type')) {
                const row = e.target.closest('.variable-row');
                const valueInput = row.querySelector('.var-value');
                
                if (e.target.value === 'secretRef') {
                    // Show secret selector
                    if (secretsCache.length > 0) {
                        const select = document.createElement('select');
                        select.className = 'var-value';
                        secretsCache.forEach(s => {
                            const option = document.createElement('option');
                            option.value = s.id;
                            option.textContent = s.name;
                            select.appendChild(option);
                        });
                        valueInput.replaceWith(select);
                    } else {
                        valueInput.placeholder = 'No secrets available - create one first';
                    }
                } else {
                    // Show text input
                    if (valueInput.tagName === 'SELECT') {
                        const input = document.createElement('input');
                        input.type = 'text';
                        input.className = 'var-value';
                        input.placeholder = '${escapeJs(texts.variableValue)}';
                        valueInput.replaceWith(input);
                    }
                }
            }
        });

        // 模态框控制函数
        function showEnvVarModal() {
            modal.classList.add('show');
            modalSearch.focus();
            if (allEnvVars.length === 0) {
                vscode.postMessage({ command: 'searchEnvVars', keyword: '' });
            } else {
                displayModalResults(allEnvVars);
            }
        }
        
        function closeEnvVarModal() {
            modal.classList.remove('show');
            modalSearch.value = '';
            currentCategory = 'all';
        }
        
        function closeModalOnBackdrop(event) {
            if (event.target === modal) {
                closeEnvVarModal();
            }
        }
        
        // ESC键关闭模态框
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('show')) {
                closeEnvVarModal();
            }
        });
        
        // 模态框搜索
        modalSearch.addEventListener('input', (e) => {
            const keyword = e.target.value.trim();
            clearTimeout(searchTimeout);
            
            searchTimeout = setTimeout(() => {
                if (keyword.length === 0) {
                    displayModalResults(allEnvVars);
                } else {
                    vscode.postMessage({ command: 'searchEnvVars', keyword });
                }
            }, 300);
        });
        
        function updateCategories(results) {
            const categories = new Set(['all']);
            results.forEach(item => categories.add(item.category));
            
            modalCategories.innerHTML = Array.from(categories).map(cat => \`
                <button class="category-tag \${currentCategory === cat ? 'active' : ''}" 
                        onclick="filterByCategory('\${cat}')">
                    \${cat === 'all' ? '${texts.all || '全部'}' : cat}
                </button>
            \`).join('');
        }
        
        function filterByCategory(category) {
            currentCategory = category;
            const filtered = category === 'all' ? allEnvVars : allEnvVars.filter(item => item.category === category);
            displayModalResults(filtered);
            updateCategories(allEnvVars);
        }
        
        function displayModalResults(results) {
            if (results.length === 0) {
                modalEnvList.innerHTML = '<div class="no-results">${texts.noResults || '未找到匹配的环境变量'}</div>';
                return;
            }
            
            modalEnvList.innerHTML = results.map(item => \`
                <div class="env-item" onclick="selectEnvVar('\${escapeJs(item.key || '')}', '\${escapeJs(item.example || '')}')">
                    <div class="env-item-key">\${item.key || ''}</div>
                    <div class="env-item-desc">\${item.description || ''}</div>
                    <div class="env-item-example">\${item.example ? '示例: ' + item.example : ''}</div>
                    <span class="env-item-category">\${item.category || ''}</span>
                </div>
            \`).join('');
        }
        
        function selectEnvVar(key, example) {
            const existingKeys = Array.from(document.querySelectorAll('.var-key')).map(input => input.value);
            
            if (existingKeys.includes(key)) {
                // 如果已存在，更新值
                document.querySelectorAll('.variable-row').forEach(row => {
                    const keyInput = row.querySelector('.var-key');
                    if (keyInput.value === key) {
                        const valueInput = row.querySelector('.var-value');
                        if (valueInput.tagName === 'INPUT' && !valueInput.value.trim()) {
                            valueInput.value = example;
                        }
                        valueInput.focus();
                    }
                });
            } else {
                // 添加新行
                const list = document.getElementById('variables-list');
                const row = document.createElement('div');
                row.className = 'variable-row';
                row.dataset.index = varIndex;
                row.innerHTML = \`
                    <input type="text" class="var-key" placeholder="${escapeJs(texts.variableName)}" value="\${key}">
                    <input type="text" class="var-value" placeholder="${escapeJs(texts.variableValue)}" value="\${example}">
                    <select class="var-type">
                        <option value="literal">${escapeJs(texts.typeLiteral)}</option>
                        <option value="secretRef">${escapeJs(texts.typeSecretRef)}</option>
                    </select>
                    <select class="var-mode" title="${escapeJs(texts.modeHint || '覆盖：替换原值；前置：新值在前；追加：新值在后')}">
                        <option value="override">${escapeJs(texts.modeOverride || '覆盖')}</option>
                        <option value="prepend">${escapeJs(texts.modePrepend || '前置')}</option>
                        <option value="append">${escapeJs(texts.modeAppend || '追加')}</option>
                    </select>
                    <label style="display: flex; align-items: center; gap: 4px; justify-content: center;"><input type="checkbox" class="var-active" checked> Active</label>
                    <button class="btn btn-danger btn-small" onclick="removeVariable(\${varIndex})">${escapeJs(texts.delete)}</button>
                \`;
                list.appendChild(row);
                varIndex++;
                
                // 聚焦到值输入框
                setTimeout(() => {
                    row.querySelector('.var-value').focus();
                    row.querySelector('.var-value').select();
                }, 100);
            }
            
            // 关闭模态框
            closeEnvVarModal();
        }
        
        function escapeJs(str) {
            if (str == null) return '';
            return String(str).replace(/\\\\/g, '\\\\\\\\').replace(/'/g, "\\\\'").replace(/"/g, '\\\\"');
        }

        function addVariable() {
            const list = document.getElementById('variables-list');
            const row = document.createElement('div');
            row.className = 'variable-row';
            row.dataset.index = varIndex;
            row.innerHTML = \`
                <input type="text" class="var-key" placeholder="${escapeJs(texts.variableName)}">
                <input type="text" class="var-value" placeholder="${escapeJs(texts.variableValue)}">
                <select class="var-type">
                    <option value="literal">${escapeJs(texts.typeLiteral)}</option>
                    <option value="secretRef">${escapeJs(texts.typeSecretRef)}</option>
                </select>
                <select class="var-mode" title="${escapeJs(texts.modeHint || '覆盖：替换原值；前置：新值在前；追加：新值在后')}">
                    <option value="override">${escapeJs(texts.modeOverride || '覆盖')}</option>
                    <option value="prepend">${escapeJs(texts.modePrepend || '前置')}</option>
                    <option value="append">${escapeJs(texts.modeAppend || '追加')}</option>
                </select>
                <label style="display: flex; align-items: center; gap: 4px; justify-content: center;"><input type="checkbox" class="var-active" checked> Active</label>
                <button class="btn btn-danger btn-small" onclick="removeVariable(\${varIndex})">${escapeJs(texts.delete)}</button>
            \`;
            list.appendChild(row);
            varIndex++;
        }

        function removeVariable(index) {
            const row = document.querySelector(\`[data-index="\${index}"]\`);
            if (row) {
                row.remove();
            }
        }

        function save() {
            const name = document.getElementById('profile-name').value.trim();
            const description = document.getElementById('profile-desc').value.trim();
            const scope = document.getElementById('profile-scope').value;
            const icon = document.getElementById('profile-icon').value.trim();
            const color = document.getElementById('profile-color').value;
            const autoRunCommand = document.getElementById('profile-autorun').value.trim();

            if (!name) {
                alert('${escapeJs(texts.enterName)}');
                return;
            }

            const rows = document.querySelectorAll('.variable-row');
            const variables = [];
            rows.forEach(row => {
                const key = row.querySelector('.var-key').value.trim();
                const valueEl = row.querySelector('.var-value');
                const value = valueEl.tagName === 'SELECT' ? valueEl.value : valueEl.value.trim();
                const type = row.querySelector('.var-type').value;
                const mode = row.querySelector('.var-mode').value;
                const isActive = row.querySelector('.var-active').checked;

                if (key) {
                    variables.push({ key, value, type, mode, isActive });
                }
            });

            vscode.postMessage({
                command: 'save',
                name,
                description,
                scope,
                icon,
                color,
                autoRunCommand,
                variables
            });
        }

        function cancel() {
            vscode.postMessage({ command: 'cancel' });
        }
    </script>
</body>
</html>`;
    }

    /**
     * 获取常用 Codicon 图标列表
     * 用于终端图标选择
     */
    private _getCodiconList(): Array<{ id: string; label: string }> {
        return [
            // 开发工具
            { id: 'terminal', label: 'Terminal' },
            { id: 'code', label: 'Code' },
            { id: 'terminal-bash', label: 'Bash' },
            { id: 'terminal-cmd', label: 'CMD' },
            { id: 'terminal-powershell', label: 'PowerShell' },
            { id: 'console', label: 'Console' },
            // 状态图标
            { id: 'rocket', label: 'Rocket' },
            { id: 'zap', label: 'Zap' },
            { id: 'flame', label: 'Flame' },
            { id: 'pulse', label: 'Pulse' },
            // 工具
            { id: 'gear', label: 'Gear' },
            { id: 'tools', label: 'Tools' },
            { id: 'wrench', label: 'Wrench' },
            { id: 'settings-gear', label: 'Settings' },
            // 调试
            { id: 'bug', label: 'Bug' },
            { id: 'debug', label: 'Debug' },
            { id: 'debug-alt', label: 'Debug Alt' },
            { id: 'beaker', label: 'Beaker' },
            // 文件/文档
            { id: 'file', label: 'File' },
            { id: 'file-code', label: 'File Code' },
            { id: 'folder', label: 'Folder' },
            { id: 'package', label: 'Package' },
            // 网络/云
            { id: 'cloud', label: 'Cloud' },
            { id: 'globe', label: 'Globe' },
            { id: 'server', label: 'Server' },
            { id: 'database', label: 'Database' },
            // 安全
            { id: 'lock', label: 'Lock' },
            { id: 'key', label: 'Key' },
            { id: 'shield', label: 'Shield' },
            // 状态
            { id: 'check', label: 'Check' },
            { id: 'error', label: 'Error' },
            { id: 'warning', label: 'Warning' },
            { id: 'info', label: 'Info' },
            // 符号
            { id: 'symbol-method', label: 'Method' },
            { id: 'symbol-class', label: 'Class' },
            { id: 'symbol-variable', label: 'Variable' },
            { id: 'symbol-namespace', label: 'Namespace' },
            // 其他
            { id: 'vm', label: 'VM' },
            { id: 'home', label: 'Home' },
            { id: 'heart', label: 'Heart' },
            { id: 'star', label: 'Star' },
            { id: 'lightbulb', label: 'Lightbulb' },
            { id: 'search', label: 'Search' },
            { id: 'play', label: 'Play' },
            { id: 'run', label: 'Run' }
        ];
    }

    public dispose() {
        ProfileEditorPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const disposable = this._disposables.pop();
            if (disposable) {
                disposable.dispose();
            }
        }
    }
}
