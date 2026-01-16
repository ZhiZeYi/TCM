/**
 * SystemEnvEditorPanel - Webview panel for viewing system environment variables (Read-only)
 * Displays system env vars with special handling for PATH-like variables (semicolon-separated)
 */

import * as vscode from 'vscode';
import { t, getLocale, i18n } from '../utils/i18n';

export class SystemEnvEditorPanel {
    public static currentPanel: SystemEnvEditorPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];

    public static createOrShow(extensionUri: vscode.Uri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (SystemEnvEditorPanel.currentPanel) {
            SystemEnvEditorPanel.currentPanel._panel.reveal(column);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'systemEnvEditor',
            'System Environment Variables',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        SystemEnvEditorPanel.currentPanel = new SystemEnvEditorPanel(panel, extensionUri);
    }

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
        this._panel = panel;
        this._extensionUri = extensionUri;

        this._update();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'refresh':
                        this._update();
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    private _update() {
        this._panel.webview.html = this._getHtmlForWebview();
    }

    private _getHtmlForWebview(): string {
        const locale = getLocale();
        const texts = i18n[locale];

        // Get system environment variables
        const envVars = process.env;
        const sortedKeys = Object.keys(envVars).sort();

        // Identify PATH-like variables (contain semicolons on Windows or colons on Unix)
        const pathLikeVars = ['PATH', 'Path', 'PATHEXT', 'PSModulePath', 'PYTHONPATH', 'CLASSPATH'];
        const isWindows = process.platform === 'win32';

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
                .replace(/\n/g, '\\n')
                .replace(/\r/g, '\\r');

        return `<!DOCTYPE html>
<html lang="${locale}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>System Environment Variables</title>
    <style>
        * { box-sizing: border-box; }
        body {
            padding: 0;
            margin: 0;
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            height: 100vh;
            display: flex;
            flex-direction: column;
        }
        .toolbar {
            padding: 12px 16px;
            border-bottom: 1px solid var(--vscode-panel-border);
            display: flex;
            gap: 10px;
            align-items: center;
            background: var(--vscode-sideBar-background);
        }
        .search-box {
            flex: 1;
            max-width: 400px;
            padding: 6px 10px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            font-size: 13px;
        }
        .search-box:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        .btn {
            padding: 6px 14px;
            border: none;
            cursor: pointer;
            border-radius: 3px;
            font-size: 13px;
            white-space: nowrap;
        }
        .btn-secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-secondary:hover {
            background: var(--vscode-button-secondaryHoverBackground);
        }
        .content {
            flex: 1;
            overflow: hidden;
            display: flex;
        }
        .var-list {
            width: 280px;
            border-right: 1px solid var(--vscode-panel-border);
            overflow-y: auto;
            background: var(--vscode-sideBar-background);
        }
        .var-item {
            padding: 8px 16px;
            cursor: pointer;
            border-bottom: 1px solid var(--vscode-widget-border);
            font-size: 13px;
        }
        .var-item:hover {
            background: var(--vscode-list-hoverBackground);
        }
        .var-item.active {
            background: var(--vscode-list-activeSelectionBackground);
            color: var(--vscode-list-activeSelectionForeground);
        }
        .var-item.hidden {
            display: none;
        }
        .editor-panel {
            flex: 1;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        .editor-header {
            padding: 16px 20px;
            border-bottom: 1px solid var(--vscode-panel-border);
        }
        .editor-title {
            font-size: 16px;
            font-weight: 600;
            font-family: var(--vscode-editor-font-family);
        }
        .editor-content {
            flex: 1;
            padding: 20px;
            overflow-y: auto;
        }
        .empty-state {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100%;
            color: var(--vscode-descriptionForeground);
        }
        .empty-state-icon {
            font-size: 48px;
            margin-bottom: 16px;
            opacity: 0.5;
        }
        .values-container {
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        .value-row {
            display: flex;
            gap: 8px;
            align-items: center;
        }
        .value-row input {
            flex: 1;
            padding: 6px 10px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            font-family: var(--vscode-editor-font-family);
            font-size: 13px;
        }
        .single-value-editor input {
            width: 100%;
        }
        .info-hint {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-top: 12px;
            padding: 10px;
            background: var(--vscode-textBlockQuote-background);
            border-left: 3px solid var(--vscode-textBlockQuote-border);
            border-radius: 3px;
        }
    </style>
</head>
<body>
    <div class="toolbar">
        <input type="text" class="search-box" id="search-box" placeholder="Search environment variables..." />
        <button class="btn btn-secondary" onclick="refresh()">Refresh</button>
    </div>
    
    <div class="content">
        <div class="var-list" id="var-list">
            ${sortedKeys.map(key => `
                <div class="var-item" data-key="${escapeHtml(key)}" onclick="selectVar('${escapeJs(key)}')">
                    ${escapeHtml(key)}
                </div>
            `).join('')}
        </div>
        
        <div class="editor-panel" id="editor-panel">
            <div class="empty-state">
                <div class="empty-state-icon">📝</div>
                <div>Select a variable to view</div>
            </div>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const envData = ${JSON.stringify(Object.fromEntries(sortedKeys.map(k => [k, envVars[k] || ''])))};
        const pathLikeVars = ${JSON.stringify(pathLikeVars)};
        const isWindows = ${isWindows};
        let currentVar = null;

        // Search functionality
        document.getElementById('search-box').addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            const items = document.querySelectorAll('.var-item');
            
            items.forEach(item => {
                const key = item.dataset.key.toLowerCase();
                if (key.includes(query)) {
                    item.classList.remove('hidden');
                } else {
                    item.classList.add('hidden');
                }
            });
        });

        function selectVar(key) {
            currentVar = key;
            
            // Update active state
            document.querySelectorAll('.var-item').forEach(item => {
                item.classList.toggle('active', item.dataset.key === key);
            });
            
            renderEditor(key);
        }

        function renderEditor(key) {
            const value = envData[key] || '';
            const isPathLike = pathLikeVars.includes(key);
            
            // Parse values - only split by semicolon on Windows for PATH-like vars
            let values;
            if (isPathLike) {
                // On Windows, split by semicolon; on Unix, split by colon
                const separator = isWindows ? ';' : ':';
                values = value.split(separator).filter(v => v.trim());
            } else {
                values = [value];
            }
            
            const editor = document.getElementById('editor-panel');
            editor.innerHTML = \`
                <div class="editor-header">
                    <div class="editor-title">\${escapeHtml(key)}</div>
                </div>
                <div class="editor-content">
                    \${isPathLike ? renderMultiValueEditor(values) : renderSingleValueEditor(values[0])}
                    <div class="info-hint">
                        📋 Read-only view. Environment variables are displayed as currently loaded in VS Code.
                    </div>
                </div>
            \`;
        }

        function renderSingleValueEditor(value) {
            return \`
                <div class="single-value-editor">
                    <div class="value-row">
                        <input type="text" value="\${escapeHtml(value || '')}" readonly />
                    </div>
                </div>
            \`;
        }

        function renderMultiValueEditor(values) {
            return \`
                <div class="values-container">
                    \${values.map((v, i) => \`
                        <div class="value-row" data-index="\${i}">
                            <input type="text" value="\${escapeHtml(v)}" readonly />
                        </div>
                    \`).join('')}
                </div>
            \`;
        }

        function refresh() {
            vscode.postMessage({ command: 'refresh' });
        }

        function escapeHtml(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        }
    </script>
</body>
</html>`;
    }

    public dispose() {
        SystemEnvEditorPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const disposable = this._disposables.pop();
            if (disposable) {
                disposable.dispose();
            }
        }
    }
}
