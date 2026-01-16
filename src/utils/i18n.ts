/**
 * 国际化 (i18n) 模块
 * 提供多语言支持
 */

import * as vscode from 'vscode';

/**
 * 支持的语言
 */
export type SupportedLocale = 'zh-cn' | 'en';

/**
 * 获取当前语言环境
 */
export function getLocale(): SupportedLocale {
    const locale = vscode.env.language.toLowerCase();
    return locale.startsWith('zh') ? 'zh-cn' : 'en';
}

/**
 * 翻译文本映射
 */
export const i18n = {
    'zh-cn': {
        // 配置相关
        newConfig: '新建环境变量配置',
        editConfig: '编辑',
        configName: '配置名称',
        configDesc: '配置描述',
        customTab: '自定义',
        globalTab: '全局环境变量',
        variableName: '变量名',
        variableValue: '变量值',
        variableType: '变量类型',
        addVariable: '+ 添加变量',
        save: '保存',
        cancel: '取消',
        delete: '删除',
        apply: '应用到终端',
        refresh: '刷新',
        
        // 提示消息
        noActiveTerminal: '未找到激活的终端，请先打开一个终端。',
        applied: '已应用环境变量',
        configSaved: '配置已保存',
        configDeleted: '配置已删除',
        confirmDelete: '确定要删除吗？',
        deleteButton: '删除',
        enterName: '请输入配置名称',
        enterDesc: '例如：开发环境配置',
        addAtLeastOne: '请至少添加一个环境变量',
        doubleClickToCopy: '双击可复制到自定义变量中',
        copiedToCustom: '已复制到自定义变量',
        searchEnvVars: '搜索常用环境变量',
        searchEnvVarsPlaceholder: '输入关键字搜索 (如: proxy, java, node...)',
        noResults: '未找到匹配的环境变量',
        addEmptyVariable: '+ 添加空白变量',
        all: '全部',
        
        // 密钥相关
        secretsTitle: '密钥管理',
        addSecret: '添加密钥',
        editSecret: '编辑密钥',
        deleteSecret: '删除密钥',
        secretName: '密钥名称',
        secretDesc: '密钥描述',
        secretValue: '密钥值',
        enterSecretName: '请输入密钥名称',
        enterSecretDesc: '例如：用于访问 GitHub API',
        enterSecretValue: '请输入密钥值（不会显示）',
        secretSaved: '密钥已保存',
        secretDeleted: '密钥已删除',
        confirmDeleteSecret: '确定要删除此密钥吗？',
        noSecrets: '暂无密钥',
        selectSecret: '选择密钥',
        
        // 类型选择
        typeLiteral: '普通文本',
        typeSecretRef: '密钥引用',
        
        // 模式选择
        modeOverride: '覆盖',
        modePrepend: '前置',
        modeAppend: '追加',
        modeHint: '覆盖：替换原值；前置：新值在前（优先级高）；追加：新值在后',
        
        // 错误消息
        secretNotFound: '密钥未找到',
        failedToLoadSecret: '加载密钥失败',
        
        // Profile 相关
        profiles: '配置列表',
        addProfile: '添加配置',
        editProfile: '编辑配置',
        deleteProfile: '删除配置',
        applyProfile: '应用配置',
        launchProfile: '启动终端',
        terminalLaunched: '终端已启动',
        profileCreated: '配置已创建',
        profileDeleted: '配置已删除',
        profileNotFound: '配置未找到',
        selectScope: '选择范围',
        scope: '范围',
        workspace: '工作区',
        global: '全局',
        extendsFrom: '继承自',
        variables: '变量',
        nameRequired: '名称不能为空',
        commandsCopied: '命令已复制到剪贴板',
        copyFailed: '复制命令失败',
        
        // 导入导出
        importEnvFile: '导入 .env 文件',
        importFromEnv: '从 .env 导入',
        importFromEnvHint: '从 .env 文件导入环境变量',
        selectEnvFile: '选择 .env 文件',
        importSuccess: '导入成功',
        importFailed: '导入失败',
        noVariablesFound: '文件中未找到环境变量',
        replaceVariables: '是否替换当前所有变量？\n\n确定 = 替换所有变量\n取消 = 追加到现有变量',
        exportProfile: '导出配置',
        exportToJson: '导出为 JSON',
        exportToEnv: '导出为 .env',
        exportSuccess: '配置已导出',
        exportFailed: '导出失败',
        importFromJson: '从 JSON 导入',
        selectJsonFile: '选择 JSON 文件',
        importJsonSuccess: '配置已导入',
        
        // 模板
        createFromTemplate: '从模板创建',
        selectTemplate: '选择模板',
        templateCreated: '已从模板创建配置',
        createFailed: '创建失败',
        
        // SSH 相关
        'ssh.title': 'SSH 连接',
        'ssh.add': '添加 SSH 连接',
        'ssh.edit': '编辑 SSH 连接',
        'ssh.delete': '删除 SSH 连接',
        'ssh.connect': '连接',
        'ssh.test': '测试连接',
        'ssh.global': '全局',
        'ssh.workspace': '工作区',
        'ssh.name': '连接名称',
        'ssh.description': '描述',
        'ssh.host': '主机地址',
        'ssh.port': '端口',
        'ssh.username': '用户名',
        'ssh.authType': '认证方式',
        'ssh.password': '密码',
        'ssh.privateKey': '私钥',
        'ssh.passwordSecret': '密码 (密钥引用)',
        'ssh.keyPath': '私钥路径',
        'ssh.passphraseSecret': '私钥密码 (密钥引用)',
        'ssh.workDir': '远程工作目录',
        'ssh.autoCommands': '自动执行命令',
        'ssh.sshOptions': 'SSH 选项',
        'ssh.tags': '标签',
        'ssh.scope': '作用域',
        'ssh.isActive': '启用此连接',
        'ssh.basicInfo': '基本信息',
        'ssh.connectionInfo': '连接信息',
        'ssh.authentication': '身份认证',
        'ssh.advancedOptions': '高级选项',
        'ssh.selectSecret': '选择密钥',
        'ssh.noPassphrase': '无密码',
        'ssh.selectKeyFile': '选择私钥文件',
        'ssh.passwordHelp': '从密钥管理中选择存储的密码',
        'ssh.passphraseHelp': '如果私钥需要密码，请从密钥管理中选择',
        'ssh.workDirHelp': '连接后自动切换到此目录',
        'ssh.autoCommandsPlaceholder': '每行一条命令，连接后自动执行',
        'ssh.autoCommandsHelp': '连接成功后自动执行的命令，每行一条',
        'ssh.sshOptionsHelp': '额外的 SSH 选项，格式：Key=Value，每行一个',
        'ssh.tagsHelp': '用逗号分隔，便于分类和搜索',
        'ssh.credentialRequired': '请提供认证凭据（密码或私钥路径）',
        'ssh.missingFields': '请填写所有必填字段',
        'ssh.invalidPort': '端口号必须在 1-65535 之间',
        'ssh.created': 'SSH 连接 "{0}" 已创建',
        'ssh.updated': 'SSH 连接 "{0}" 已更新',
        'ssh.deleted': 'SSH 连接 "{0}" 已删除',
        'ssh.duplicated': 'SSH 连接 "{0}" 已复制',
        'ssh.confirmDelete': '确定要删除 SSH 连接 "{0}" 吗？',
        'ssh.notFound': 'SSH 连接未找到',
        'ssh.disabled': 'SSH 连接 "{0}" 已禁用',
        'ssh.connectFailed': 'SSH 连接失败: {0}',
        'ssh.testSuccess': '连接测试成功',
        'ssh.testFailed': '连接测试失败',
        'ssh.copiedToClipboard': 'SSH 命令已复制到剪贴板',
        'ssh.searchPrompt': '搜索 SSH 连接',
        'ssh.searchPlaceholder': '输入名称、主机、用户名或标签',
        'ssh.noResults': '未找到匹配的 SSH 连接',
        'ssh.selectConnection': '选择 SSH 连接',
        'ssh.noRecent': '暂无最近使用的连接',
        'ssh.selectRecentConnection': '选择最近使用的连接',
        'ssh.lastUsed': '最后使用',
        'ssh.clickToConnect': '点击连接到此服务器',
        
        // 通用
        'common.yes': '是',
        'common.no': '否',
        'common.save': '保存',
        'common.cancel': '取消',
        'common.browse': '浏览...',
    },
    'en': {
        // Configuration related
        newConfig: 'New Environment Variables',
        editConfig: 'Edit',
        configName: 'Configuration Name',
        configDesc: 'Description',
        customTab: 'Custom',
        globalTab: 'Global Variables',
        variableName: 'Variable Name',
        variableValue: 'Value',
        variableType: 'Variable Type',
        addVariable: '+ Add Variable',
        save: 'Save',
        cancel: 'Cancel',
        delete: 'Delete',
        apply: 'Apply to Terminal',
        refresh: 'Refresh',
        
        // Messages
        noActiveTerminal: 'No active terminal found. Please open a terminal first.',
        applied: 'Applied environment variables',
        configSaved: 'Configuration saved',
        configDeleted: 'Configuration deleted',
        confirmDelete: 'Are you sure you want to delete?',
        deleteButton: 'Delete',
        enterName: 'Please enter configuration name',
        enterDesc: 'e.g., Development Environment',
        addAtLeastOne: 'Please add at least one variable',
        doubleClickToCopy: 'Double-click to copy to custom variables',
        copiedToCustom: 'Copied to custom variables',
        searchEnvVars: 'Search Common Environment Variables',
        searchEnvVarsPlaceholder: 'Type keyword to search (e.g., proxy, java, node...)',
        noResults: 'No matching environment variables found',
        addEmptyVariable: '+ Add Empty Variable',
        all: 'All',
        
        // Secrets related
        secretsTitle: 'Secrets',
        addSecret: 'Add Secret',
        editSecret: 'Edit Secret',
        deleteSecret: 'Delete Secret',
        secretName: 'Secret Name',
        secretDesc: 'Description',
        secretValue: 'Secret Value',
        enterSecretName: 'Enter secret name',
        enterSecretDesc: 'e.g., For accessing GitHub API',
        enterSecretValue: 'Enter secret value (hidden)',
        secretSaved: 'Secret saved',
        secretDeleted: 'Secret deleted',
        confirmDeleteSecret: 'Are you sure you want to delete this secret?',
        noSecrets: 'No secrets',
        selectSecret: 'Select Secret',
        
        // Type selection
        typeLiteral: 'Literal',
        typeSecretRef: 'Secret Reference',
        
        // Mode selection
        modeOverride: 'Override',
        modePrepend: 'Prepend',
        modeAppend: 'Append',
        modeHint: 'Replace: Overwrite value; Prepend: Add before (higher priority); Append: Add after',
        
        // Error messages
        secretNotFound: 'Secret not found',
        failedToLoadSecret: 'Failed to load secret',
        
        // Profile related
        profiles: 'Profiles',
        addProfile: 'Add Profile',
        editProfile: 'Edit Profile',
        deleteProfile: 'Delete Profile',
        applyProfile: 'Apply Profile',
        launchProfile: 'Launch Terminal',
        terminalLaunched: 'Terminal Launched',
        profileCreated: 'Profile created',
        profileDeleted: 'Profile deleted',
        profileNotFound: 'Profile not found',
        selectScope: 'Select Scope',
        scope: 'Scope',
        workspace: 'Workspace',
        global: 'Global',
        extendsFrom: 'Extends From',
        variables: 'Variables',
        nameRequired: 'Name is required',
        commandsCopied: 'Commands copied to clipboard',
        copyFailed: 'Failed to copy commands',
        
        // Import/Export
        importEnvFile: 'Import .env File',
        importFromEnv: 'Import from .env',
        importFromEnvHint: 'Import environment variables from .env file',
        selectEnvFile: 'Select .env File',
        importSuccess: 'Import successful',
        importFailed: 'Import failed',
        noVariablesFound: 'No variables found in the file',
        replaceVariables: 'Replace all current variables?\n\nOK = Replace all variables\nCancel = Append to existing variables',
        exportProfile: 'Export Profile',
        exportToJson: 'Export as JSON',
        exportToEnv: 'Export as .env',
        exportSuccess: 'Profile exported successfully',
        exportFailed: 'Export failed',
        importFromJson: 'Import from JSON',
        selectJsonFile: 'Select JSON File',
        importJsonSuccess: 'Profile imported successfully',
        
        // Templates
        createFromTemplate: 'Create from Template',
        selectTemplate: 'Select Template',
        templateCreated: 'Profile created from template',
        createFailed: 'Create failed',
        
        // SSH Related
        'ssh.title': 'SSH Connections',
        'ssh.add': 'Add SSH Connection',
        'ssh.edit': 'Edit SSH Connection',
        'ssh.delete': 'Delete SSH Connection',
        'ssh.connect': 'Connect',
        'ssh.test': 'Test Connection',
        'ssh.global': 'Global',
        'ssh.workspace': 'Workspace',
        'ssh.name': 'Connection Name',
        'ssh.description': 'Description',
        'ssh.host': 'Host',
        'ssh.port': 'Port',
        'ssh.username': 'Username',
        'ssh.authType': 'Authentication Type',
        'ssh.password': 'Password',
        'ssh.privateKey': 'Private Key',
        'ssh.passwordSecret': 'Password (Secret Ref)',
        'ssh.keyPath': 'Key File Path',
        'ssh.passphraseSecret': 'Passphrase (Secret Ref)',
        'ssh.workDir': 'Remote Working Directory',
        'ssh.autoCommands': 'Auto Commands',
        'ssh.sshOptions': 'SSH Options',
        'ssh.tags': 'Tags',
        'ssh.scope': 'Scope',
        'ssh.isActive': 'Enable this connection',
        'ssh.basicInfo': 'Basic Information',
        'ssh.connectionInfo': 'Connection Information',
        'ssh.authentication': 'Authentication',
        'ssh.advancedOptions': 'Advanced Options',
        'ssh.selectSecret': 'Select Secret',
        'ssh.noPassphrase': 'No Passphrase',
        'ssh.selectKeyFile': 'Select Key File',
        'ssh.passwordHelp': 'Select stored password from secrets',
        'ssh.passphraseHelp': 'If private key requires passphrase, select from secrets',
        'ssh.workDirHelp': 'Automatically change to this directory after connection',
        'ssh.autoCommandsPlaceholder': 'One command per line, auto-executed after connection',
        'ssh.autoCommandsHelp': 'Commands to execute after successful connection, one per line',
        'ssh.sshOptionsHelp': 'Additional SSH options, format: Key=Value, one per line',
        'ssh.tagsHelp': 'Comma-separated, for categorization and search',
        'ssh.credentialRequired': 'Please provide authentication credential (password or key path)',
        'ssh.missingFields': 'Please fill in all required fields',
        'ssh.invalidPort': 'Port must be between 1 and 65535',
        'ssh.created': 'SSH connection "{0}" created',
        'ssh.updated': 'SSH connection "{0}" updated',
        'ssh.deleted': 'SSH connection "{0}" deleted',
        'ssh.duplicated': 'SSH connection "{0}" duplicated',
        'ssh.confirmDelete': 'Are you sure you want to delete SSH connection "{0}"?',
        'ssh.notFound': 'SSH connection not found',
        'ssh.disabled': 'SSH connection "{0}" is disabled',
        'ssh.connectFailed': 'SSH connection failed: {0}',
        'ssh.testSuccess': 'Connection test successful',
        'ssh.testFailed': 'Connection test failed',
        'ssh.copiedToClipboard': 'SSH command copied to clipboard',
        'ssh.searchPrompt': 'Search SSH connections',
        'ssh.searchPlaceholder': 'Enter name, host, username or tags',
        'ssh.noResults': 'No matching SSH connections found',
        'ssh.selectConnection': 'Select SSH Connection',
        'ssh.noRecent': 'No recent connections',
        'ssh.selectRecentConnection': 'Select Recent Connection',
        'ssh.lastUsed': 'Last used',
        'ssh.clickToConnect': 'Click to connect to this server',
        
        // Common
        'common.yes': 'Yes',
        'common.no': 'No',
        'common.save': 'Save',
        'common.cancel': 'Cancel',
        'common.browse': 'Browse...',
    }
};

/**
 * 翻译键类型
 */
export type I18nKey = keyof typeof i18n['en'];

/**
 * 翻译函数
 */
export function t(key: I18nKey, ...args: string[]): string {
    const locale = getLocale();
    let text = i18n[locale][key];
    
    // Replace placeholders {0}, {1}, etc.
    args.forEach((arg, index) => {
        text = text.replace(`{${index}}`, arg);
    });
    
    return text;
}
