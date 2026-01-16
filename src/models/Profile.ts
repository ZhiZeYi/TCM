/**
 * 数据模型定义
 * 定义了配置、环境变量、密钥等核心数据结构
 */

/**
 * 变量类型
 * - literal: 普通文本值，直接存储在配置中
 * - secretRef: 密钥引用，值存储在 SecretStorage 中，配置中只存储引用 ID
 */
export type VarType = 'literal' | 'secretRef';

/**
 * 环境变量模式
 * - override: 完全覆盖原有系统环境变量
 * - prepend: 在原有值前面添加新值（新值在前，如 PATH）
 * - append: 在原有值后面添加新值（新值在后）
 */
export type EnvVarMode = 'override' | 'prepend' | 'append';

/**
 * 环境变量项（扩展版）
 */
export interface EnvVarItem {
    /** 变量名 */
    key: string;
    
    /** 
     * 变量值
     * - 当 type 为 'literal' 时，这是实际的值
     * - 当 type 为 'secretRef' 时，这是密钥的引用 ID
     */
    value: string;
    
    /** 变量类型 */
    type: VarType;
    
    /** 是否启用（允许临时禁用某个变量） */
    isActive: boolean;
    
    /** 变量说明（可选） */
    description?: string;
    
    /** 
     * 变量模式（默认为 override）
     * - override: 完全覆盖原有值
     * - prepend: 在原有值前面添加（适用于 PATH 等，新路径优先级更高）
     * - append: 在原有值后面添加（新路径优先级较低）
     */
    mode?: EnvVarMode;
}

/**
 * 配置作用域
 * - global: 全局配置，存储在用户设置中，跨项目通用
 * - workspace: 工作区配置，存储在 .vscode 目录中，项目专属
 */
export type ProfileScope = 'global' | 'workspace';

/**
 * 终端配置 Profile（完整版）
 */
export interface TerminalProfile {
    /** 唯一标识符 (UUID) */
    id: string;
    
    /** 配置名称 */
    name: string;
    
    /** 配置描述（可选） */
    description?: string;
    
    /** 配置作用域 */
    scope: ProfileScope;
    
    /** 分组名称（如 "Git", "AI", "DevOps"，用于 TreeView 分组显示） */
    group?: string;
    
    /** 分类（模板使用，如 "Development", "Cloud", "DevOps"） */
    category?: string;
    
    /** 标签（模板使用，用于搜索和过滤） */
    tags?: string[];
    
    /** 环境变量列表 */
    variables: EnvVarItem[];
    
    /** UI 定制：终端图标（Codicon ID，如 "rocket", "bug"） */
    icon?: string;
    
    /** UI 定制：终端颜色（如 "terminal.ansiRed"） */
    color?: string;
    
    /** 自动运行命令配置 */
    autoRun?: {
        /** 通用命令 */
        command: string;
        /** Windows 特有命令（覆盖 command） */
        windows?: string;
        /** macOS 特有命令（覆盖 command） */
        mac?: string;
        /** Linux 特有命令（覆盖 command） */
        linux?: string;
    };
    
    /** 继承的配置 ID（用于配置继承） */
    inherits?: string;
    
    /** 是否为临时配置（不保存历史，关闭后删除） */
    isEphemeral?: boolean;
    
    /** 创建时间戳 */
    timestamp: number;
}

/**
 * 已解析的配置（继承链已展开）
 */
export interface ResolvedProfile extends TerminalProfile {
    /** 
     * 解析后的变量列表（已合并继承链中的所有变量）
     * 子配置的变量会覆盖父配置的同名变量
     */
    resolvedVariables?: EnvVarItem[];
}

/**
 * 旧版配置结构（用于兼容性）
 * 保留此接口以支持从 v0.0.1 迁移
 */
export interface EnvVarsConfig {
    name: string;
    description: string;
    variables: { [key: string]: string };
    timestamp: number;
}

/**
 * 将旧版配置转换为新版配置
 */
export function migrateFromLegacyConfig(legacy: EnvVarsConfig): TerminalProfile {
    const variables: EnvVarItem[] = Object.entries(legacy.variables).map(([key, value]) => ({
        key,
        value,
        type: 'literal' as VarType,
        isActive: true
    }));
    
    return {
        id: generateUUID(),
        name: legacy.name,
        description: legacy.description,
        scope: 'global',
        variables,
        timestamp: legacy.timestamp
    };
}

/**
 * 生成 UUID（简化版）
 */
function generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}
