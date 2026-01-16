/**
 * TemplateSelectorPanel - 模板选择器面板
 * 
 * 在右侧 Tab 打开，支持：
 * - 分类浏览模板
 * - 详细展示模板内容
 * - 搜索和过滤
 * - 一键创建 Profile
 */

import * as vscode from 'vscode';
import { TemplateService, RemoteTemplate } from '../services/TemplateService';
import { ProfileManager } from '../services/ProfileManager';
import { t, getLocale } from '../utils/i18n';

export class TemplateSelectorPanel {
    public static currentPanel: TemplateSelectorPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private _disposables: vscode.Disposable[] = [];

    public static createOrShow(
        extensionUri: vscode.Uri,
        templateService: TemplateService,
        profileManager: ProfileManager,
        onCreated?: () => void
    ) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (TemplateSelectorPanel.currentPanel) {
            TemplateSelectorPanel.currentPanel._panel.reveal(column);
            TemplateSelectorPanel.currentPanel._refreshTemplates();
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'templateSelector',
            t('selectTemplate') || 'Select Template',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [extensionUri]
            }
        );

        TemplateSelectorPanel.currentPanel = new TemplateSelectorPanel(
            panel,
            extensionUri,
            templateService,
            profileManager,
            onCreated
        );
    }

    private constructor(
        panel: vscode.WebviewPanel,
        private extensionUri: vscode.Uri,
        private templateService: TemplateService,
        private profileManager: ProfileManager,
        private onCreated?: () => void
    ) {
        this._panel = panel;
        this._update();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        this._panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'getTemplates':
                        await this._sendTemplates();
                        return;
                    case 'getSources':
                        await this._sendSources();
                        return;
                    case 'switchSource':
                        await this._switchSource(message.sourceId);
                        return;
                    case 'createProfile':
                        await this._createProfile(message.template, message.scope);
                        return;
                    case 'refreshTemplates':
                        await this._refreshTemplates();
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    private async _sendSources() {
        const sources = this.templateService.getSources();
        this._panel.webview.postMessage({
            command: 'sourcesLoaded',
            sources
        });
    }

    private async _switchSource(sourceId: string) {
        try {
            const templates = await this.templateService.getTemplatesFromSource(sourceId);
            const detailedTemplates = templates.map(t => ({
                id: t.id,
                name: t.name,
                description: t.description,
                icon: t.icon || 'symbol-variable',
                category: (t as any).category || 'Other',
                tags: (t as any).tags || [],
                variables: t.variables.map(v => ({
                    key: v.key,
                    value: v.value || '',
                    type: v.type,
                    description: (v as any).description || ''
                }))
            }));

            this._panel.webview.postMessage({
                command: 'templatesLoaded',
                templates: detailedTemplates
            });
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to load templates: ${error}`);
        }
    }

    private async _sendTemplates() {
        try {
            const templates = await this.templateService.getTemplates();
            // 转换为详细模板格式
            const detailedTemplates = templates.map(t => ({
                id: t.id,
                name: t.name,
                description: t.description,
                icon: t.icon || 'symbol-variable',
                category: (t as any).category || 'Other',
                tags: (t as any).tags || [],
                variables: t.variables.map(v => ({
                    key: v.key,
                    value: v.value || '',
                    type: v.type,
                    description: (v as any).description || ''
                }))
            }));

            this._panel.webview.postMessage({
                command: 'templatesLoaded',
                templates: detailedTemplates
            });
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to load templates: ${error}`);
        }
    }

    private async _refreshTemplates() {
        try {
            await this.templateService.refreshTemplates();
            await this._sendTemplates();
            vscode.window.showInformationMessage('Templates refreshed');
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to refresh: ${error}`);
        }
    }

    private async _createProfile(template: any, scope: 'global' | 'workspace') {
        try {
            await this.profileManager.createFromTemplate(template.name, scope === 'workspace');
            vscode.window.showInformationMessage(`Profile "${template.name}" created successfully!`);
            if (this.onCreated) {
                this.onCreated();
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to create profile: ${error}`);
        }
    }

    private _update() {
        this._panel.webview.html = this._getHtmlForWebview();
    }

    private _getHtmlForWebview(): string {
        const locale = getLocale();
        const isZh = locale === 'zh-cn';

        return `<!DOCTYPE html>
<html lang="${locale}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${isZh ? '选择模板' : 'Select Template'}</title>
    <style>
        :root {
            --container-padding: 20px;
            --input-padding-vertical: 6px;
            --input-padding-horizontal: 10px;
        }
        
        body {
            padding: 0;
            margin: 0;
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
        }
        
        .container {
            padding: var(--container-padding);
            max-width: 900px;
            margin: 0 auto;
        }
        
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
            padding-bottom: 15px;
            border-bottom: 1px solid var(--vscode-panel-border);
        }
        
        .header h1 {
            margin: 0;
            font-size: 1.5em;
            font-weight: 500;
        }
        
        .header-actions {
            display: flex;
            gap: 10px;
        }
        
        .search-box {
            padding: 10px 15px;
            background: var(--vscode-input-background);
            border: 1px solid var(--vscode-input-border);
            border-radius: 6px;
            color: var(--vscode-input-foreground);
            font-size: 14px;
            width: 250px;
        }
        
        .search-box:focus {
            outline: none;
            border-color: var(--vscode-focusBorder);
        }
        
        .btn {
            padding: 8px 16px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 13px;
            display: inline-flex;
            align-items: center;
            gap: 6px;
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
        
        /* Category Tabs */
        .category-tabs {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-bottom: 20px;
        }
        
        .category-tab {
            padding: 6px 14px;
            background: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
            border-radius: 20px;
            cursor: pointer;
            font-size: 12px;
            transition: all 0.2s;
        }
        
        .category-tab:hover {
            opacity: 0.8;
        }
        
        .category-tab.active {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        
        /* Template Grid */
        .template-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 16px;
        }
        
        .template-card {
            background: var(--vscode-editor-background);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 8px;
            overflow: hidden;
            cursor: pointer;
            transition: all 0.2s;
        }
        
        .template-card:hover {
            border-color: var(--vscode-focusBorder);
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        
        .template-card.selected {
            border-color: var(--vscode-button-background);
            border-width: 2px;
        }
        
        .template-header {
            padding: 16px;
            display: flex;
            align-items: center;
            gap: 12px;
            background: var(--vscode-sideBar-background);
        }
        
        .template-icon {
            width: 40px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: var(--vscode-button-background);
            border-radius: 8px;
            font-size: 20px;
        }
        
        .template-title {
            flex: 1;
        }
        
        .template-title h3 {
            margin: 0 0 4px 0;
            font-size: 14px;
            font-weight: 600;
        }
        
        .template-title .category {
            font-size: 11px;
            color: var(--vscode-descriptionForeground);
        }
        
        .template-body {
            padding: 16px;
        }
        
        .template-desc {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-bottom: 12px;
            line-height: 1.5;
        }
        
        .template-vars-preview {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
        }
        
        .var-tag {
            padding: 3px 8px;
            background: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
            border-radius: 4px;
            font-size: 11px;
            font-family: var(--vscode-editor-font-family);
        }
        
        .var-tag.secret {
            background: var(--vscode-inputValidation-warningBackground);
            border: 1px solid var(--vscode-inputValidation-warningBorder);
        }
        
        .var-more {
            color: var(--vscode-descriptionForeground);
            font-size: 11px;
        }
        
        /* Detail Panel */
        .detail-panel {
            position: fixed;
            top: 0;
            right: 0;
            width: 400px;
            height: 100vh;
            background: var(--vscode-sideBar-background);
            border-left: 1px solid var(--vscode-panel-border);
            transform: translateX(100%);
            transition: transform 0.3s ease;
            overflow-y: auto;
            z-index: 100;
        }
        
        .detail-panel.open {
            transform: translateX(0);
        }
        
        .detail-header {
            padding: 20px;
            border-bottom: 1px solid var(--vscode-panel-border);
            display: flex;
            align-items: center;
            gap: 15px;
        }
        
        .detail-close {
            position: absolute;
            top: 15px;
            right: 15px;
            background: none;
            border: none;
            color: var(--vscode-foreground);
            cursor: pointer;
            font-size: 20px;
            opacity: 0.7;
        }
        
        .detail-close:hover {
            opacity: 1;
        }
        
        .detail-icon {
            width: 50px;
            height: 50px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: var(--vscode-button-background);
            border-radius: 10px;
            font-size: 24px;
        }
        
        .detail-title h2 {
            margin: 0 0 5px 0;
            font-size: 18px;
        }
        
        .detail-title .category {
            color: var(--vscode-descriptionForeground);
            font-size: 12px;
        }
        
        .detail-body {
            padding: 20px;
        }
        
        .detail-section {
            margin-bottom: 24px;
        }
        
        .detail-section h4 {
            margin: 0 0 12px 0;
            font-size: 13px;
            font-weight: 600;
            color: var(--vscode-foreground);
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .detail-desc {
            color: var(--vscode-descriptionForeground);
            font-size: 13px;
            line-height: 1.6;
        }
        
        .detail-tags {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
        }
        
        .detail-tag {
            padding: 4px 10px;
            background: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
            border-radius: 12px;
            font-size: 11px;
        }
        
        .var-list {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        
        .var-item {
            padding: 12px;
            background: var(--vscode-editor-background);
            border-radius: 6px;
            border: 1px solid var(--vscode-panel-border);
        }
        
        .var-item-header {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 6px;
        }
        
        .var-key {
            font-family: var(--vscode-editor-font-family);
            font-weight: 600;
            font-size: 13px;
        }
        
        .var-type {
            padding: 2px 6px;
            border-radius: 3px;
            font-size: 10px;
            text-transform: uppercase;
        }
        
        .var-type.literal {
            background: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
        }
        
        .var-type.secret {
            background: var(--vscode-inputValidation-warningBackground);
            color: var(--vscode-inputValidation-warningForeground);
        }
        
        .var-desc {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
        }
        
        .var-default {
            margin-top: 6px;
            font-size: 11px;
            color: var(--vscode-textLink-foreground);
        }
        
        .detail-actions {
            padding: 20px;
            border-top: 1px solid var(--vscode-panel-border);
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        
        .scope-selector {
            display: flex;
            gap: 10px;
            margin-bottom: 10px;
        }
        
        .scope-option {
            flex: 1;
            padding: 12px;
            background: var(--vscode-editor-background);
            border: 2px solid var(--vscode-panel-border);
            border-radius: 8px;
            cursor: pointer;
            text-align: center;
            transition: all 0.2s;
        }
        
        .scope-option:hover {
            border-color: var(--vscode-focusBorder);
        }
        
        .scope-option.selected {
            border-color: var(--vscode-button-background);
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        
        .scope-option .icon {
            font-size: 20px;
            margin-bottom: 6px;
        }
        
        .scope-option .label {
            font-size: 12px;
            font-weight: 500;
        }
        
        .create-btn {
            padding: 14px;
            font-size: 14px;
            font-weight: 500;
        }
        
        /* Loading */
        .loading {
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 60px;
            color: var(--vscode-descriptionForeground);
        }
        
        .spinner {
            width: 30px;
            height: 30px;
            border: 3px solid var(--vscode-panel-border);
            border-top-color: var(--vscode-button-background);
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin-right: 15px;
        }
        
        @keyframes spin {
            to { transform: rotate(360deg); }
        }
        
        /* Empty state */
        .empty-state {
            text-align: center;
            padding: 60px 20px;
            color: var(--vscode-descriptionForeground);
        }
        
        .empty-state .icon {
            font-size: 48px;
            margin-bottom: 15px;
            opacity: 0.5;
        }
        
        /* Overlay */
        .overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0,0,0,0.3);
            opacity: 0;
            visibility: hidden;
            transition: all 0.3s;
            z-index: 99;
        }
        
        .overlay.open {
            opacity: 1;
            visibility: visible;
        }
        
        /* Source Selector */
        .source-selector {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 15px;
            padding: 10px 15px;
            background: var(--vscode-sideBar-background);
            border-radius: 6px;
        }
        
        .source-selector label {
            font-size: 13px;
            color: var(--vscode-descriptionForeground);
            white-space: nowrap;
        }
        
        .source-select {
            flex: 1;
            padding: 8px 12px;
            background: var(--vscode-input-background);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            color: var(--vscode-input-foreground);
            font-size: 13px;
            cursor: pointer;
        }
        
        .source-select:focus {
            outline: none;
            border-color: var(--vscode-focusBorder);
        }
        
        .source-status {
            font-size: 11px;
            padding: 4px 8px;
            border-radius: 10px;
            background: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
        }
        
        .source-status.loading {
            background: var(--vscode-inputValidation-infoBackground);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${isZh ? '📦 Profile 模板库' : '📦 Profile Templates'}</h1>
            <div class="header-actions">
                <input type="text" class="search-box" id="searchBox" placeholder="${isZh ? '搜索模板...' : 'Search templates...'}">
                <button class="btn btn-secondary" onclick="refreshTemplates()">
                    ↻ ${isZh ? '刷新' : 'Refresh'}
                </button>
            </div>
        </div>
        
        <div class="source-selector">
            <label>📁 ${isZh ? '数据源:' : 'Source:'}</label>
            <select class="source-select" id="sourceSelect" onchange="switchSource(this.value)">
                <option value="auto">${isZh ? '自动选择' : 'Auto'}</option>
            </select>
            <span class="source-status" id="sourceStatus">${isZh ? '已加载' : 'Loaded'}</span>
        </div>
        
        <div class="category-tabs" id="categoryTabs">
            <span class="category-tab active" data-category="all">${isZh ? '全部' : 'All'}</span>
        </div>
        
        <div id="templateContainer">
            <div class="loading">
                <div class="spinner"></div>
                ${isZh ? '加载模板中...' : 'Loading templates...'}
            </div>
        </div>
    </div>
    
    <div class="overlay" id="overlay" onclick="closeDetail()"></div>
    
    <div class="detail-panel" id="detailPanel">
        <button class="detail-close" onclick="closeDetail()">×</button>
        <div class="detail-header">
            <div class="detail-icon" id="detailIcon">📦</div>
            <div class="detail-title">
                <h2 id="detailName">Template Name</h2>
                <div class="category" id="detailCategory">Category</div>
            </div>
        </div>
        <div class="detail-body">
            <div class="detail-section">
                <h4>📝 ${isZh ? '描述' : 'Description'}</h4>
                <p class="detail-desc" id="detailDesc"></p>
            </div>
            <div class="detail-section" id="tagsSection">
                <h4>🏷️ ${isZh ? '标签' : 'Tags'}</h4>
                <div class="detail-tags" id="detailTags"></div>
            </div>
            <div class="detail-section">
                <h4>📋 ${isZh ? '环境变量' : 'Environment Variables'} (<span id="varCount">0</span>)</h4>
                <div class="var-list" id="detailVars"></div>
            </div>
        </div>
        <div class="detail-actions">
            <div class="scope-selector">
                <div class="scope-option selected" data-scope="global" onclick="selectScope('global')">
                    <div class="icon">🌐</div>
                    <div class="label">${isZh ? '全局' : 'Global'}</div>
                </div>
                <div class="scope-option" data-scope="workspace" onclick="selectScope('workspace')">
                    <div class="icon">📁</div>
                    <div class="label">${isZh ? '工作区' : 'Workspace'}</div>
                </div>
            </div>
            <button class="btn btn-primary create-btn" onclick="createProfile()">
                ✨ ${isZh ? '创建 Profile' : 'Create Profile'}
            </button>
        </div>
    </div>
    
    <script>
        const vscode = acquireVsCodeApi();
        let templates = [];
        let categories = [];
        let sources = [];
        let currentSource = 'auto';
        let selectedTemplate = null;
        let selectedScope = 'global';
        let currentCategory = 'all';
        
        // Initialize
        vscode.postMessage({ command: 'getSources' });
        vscode.postMessage({ command: 'getTemplates' });
        
        // Search
        document.getElementById('searchBox').addEventListener('input', (e) => {
            renderTemplates(filterTemplates(e.target.value, currentCategory));
        });
        
        // Message handler
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
                case 'sourcesLoaded':
                    sources = message.sources;
                    renderSourceSelector();
                    break;
                case 'templatesLoaded':
                    templates = message.templates;
                    categories = [...new Set(templates.map(t => t.category))];
                    renderCategoryTabs();
                    renderTemplates(templates);
                    updateSourceStatus('${isZh ? '已加载' : 'Loaded'}', false);
                    break;
            }
        });
        
        function renderSourceSelector() {
            const select = document.getElementById('sourceSelect');
            select.innerHTML = '<option value="auto">${isZh ? '自动选择' : 'Auto'}</option>';
            sources.forEach(s => {
                const icon = s.type === 'github' ? '🐙' : s.type === 'gitee' ? '🦥' : s.type === 'builtin' ? '📦' : '🌐';
                select.innerHTML += \`<option value="\${s.id}">\${icon} \${s.name}</option>\`;
            });
        }
        
        function switchSource(sourceId) {
            currentSource = sourceId;
            updateSourceStatus('${isZh ? '加载中...' : 'Loading...'}', true);
            
            if (sourceId === 'auto') {
                vscode.postMessage({ command: 'getTemplates' });
            } else {
                vscode.postMessage({ command: 'switchSource', sourceId });
            }
        }
        
        function updateSourceStatus(text, isLoading) {
            const status = document.getElementById('sourceStatus');
            status.textContent = text;
            status.classList.toggle('loading', isLoading);
        }
        
        function renderCategoryTabs() {
            const tabs = document.getElementById('categoryTabs');
            tabs.innerHTML = '<span class="category-tab active" data-category="all" onclick="filterByCategory(\\'all\\')">${isZh ? '全部' : 'All'}</span>';
            categories.forEach(cat => {
                tabs.innerHTML += \`<span class="category-tab" data-category="\${cat}" onclick="filterByCategory('\${cat}')">\${cat}</span>\`;
            });
        }
        
        function filterByCategory(category) {
            currentCategory = category;
            document.querySelectorAll('.category-tab').forEach(tab => {
                tab.classList.toggle('active', tab.dataset.category === category);
            });
            const searchValue = document.getElementById('searchBox').value;
            renderTemplates(filterTemplates(searchValue, category));
        }
        
        function filterTemplates(search, category) {
            return templates.filter(t => {
                const matchCategory = category === 'all' || t.category === category;
                const matchSearch = !search || 
                    t.name.toLowerCase().includes(search.toLowerCase()) ||
                    t.description.toLowerCase().includes(search.toLowerCase()) ||
                    t.tags.some(tag => tag.toLowerCase().includes(search.toLowerCase()));
                return matchCategory && matchSearch;
            });
        }
        
        function renderTemplates(list) {
            const container = document.getElementById('templateContainer');
            
            if (list.length === 0) {
                container.innerHTML = \`
                    <div class="empty-state">
                        <div class="icon">🔍</div>
                        <p>${isZh ? '没有找到匹配的模板' : 'No templates found'}</p>
                    </div>
                \`;
                return;
            }
            
            container.innerHTML = '<div class="template-grid">' + list.map(t => \`
                <div class="template-card" onclick="showDetail('\${t.id}')">
                    <div class="template-header">
                        <div class="template-icon">
                            <span class="codicon codicon-\${t.icon || 'symbol-variable'}"></span>
                        </div>
                        <div class="template-title">
                            <h3>\${t.name}</h3>
                            <span class="category">\${t.category}</span>
                        </div>
                    </div>
                    <div class="template-body">
                        <p class="template-desc">\${t.description}</p>
                        <div class="template-vars-preview">
                            \${t.variables.slice(0, 3).map(v => \`
                                <span class="var-tag \${v.type === 'secretRef' ? 'secret' : ''}">\${v.key}</span>
                            \`).join('')}
                            \${t.variables.length > 3 ? \`<span class="var-more">+\${t.variables.length - 3} more</span>\` : ''}
                        </div>
                    </div>
                </div>
            \`).join('') + '</div>';
        }
        
        function showDetail(templateId) {
            selectedTemplate = templates.find(t => t.id === templateId);
            if (!selectedTemplate) return;
            
            document.getElementById('detailIcon').innerHTML = \`<span class="codicon codicon-\${selectedTemplate.icon || 'symbol-variable'}"></span>\`;
            document.getElementById('detailName').textContent = selectedTemplate.name;
            document.getElementById('detailCategory').textContent = selectedTemplate.category;
            document.getElementById('detailDesc').textContent = selectedTemplate.description;
            document.getElementById('varCount').textContent = selectedTemplate.variables.length;
            
            // Tags
            const tagsSection = document.getElementById('tagsSection');
            if (selectedTemplate.tags && selectedTemplate.tags.length > 0) {
                tagsSection.style.display = 'block';
                document.getElementById('detailTags').innerHTML = selectedTemplate.tags.map(tag => 
                    \`<span class="detail-tag">\${tag}</span>\`
                ).join('');
            } else {
                tagsSection.style.display = 'none';
            }
            
            // Variables
            document.getElementById('detailVars').innerHTML = selectedTemplate.variables.map(v => \`
                <div class="var-item">
                    <div class="var-item-header">
                        <span class="var-key">\${v.key}</span>
                        <span class="var-type \${v.type === 'secretRef' ? 'secret' : 'literal'}">
                            \${v.type === 'secretRef' ? '🔐 Secret' : 'Literal'}
                        </span>
                    </div>
                    \${v.description ? \`<div class="var-desc">\${v.description}</div>\` : ''}
                    \${v.value ? \`<div class="var-default">Default: <code>\${v.value}</code></div>\` : ''}
                </div>
            \`).join('');
            
            document.getElementById('detailPanel').classList.add('open');
            document.getElementById('overlay').classList.add('open');
        }
        
        function closeDetail() {
            document.getElementById('detailPanel').classList.remove('open');
            document.getElementById('overlay').classList.remove('open');
            selectedTemplate = null;
        }
        
        function selectScope(scope) {
            selectedScope = scope;
            document.querySelectorAll('.scope-option').forEach(opt => {
                opt.classList.toggle('selected', opt.dataset.scope === scope);
            });
        }
        
        function createProfile() {
            if (!selectedTemplate) return;
            vscode.postMessage({
                command: 'createProfile',
                template: selectedTemplate,
                scope: selectedScope
            });
            closeDetail();
        }
        
        function refreshTemplates() {
            document.getElementById('templateContainer').innerHTML = \`
                <div class="loading">
                    <div class="spinner"></div>
                    ${isZh ? '刷新中...' : 'Refreshing...'}
                </div>
            \`;
            vscode.postMessage({ command: 'refreshTemplates' });
        }
    </script>
</body>
</html>`;
    }

    public dispose() {
        TemplateSelectorPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }
}
