/**
 * SSH Connection Model
 * 定义SSH连接的数据结构
 */

/**
 * SSH身份验证类型
 * - password: 密码认证
 * - privateKey: 私钥认证
 */
export type SSHAuthType = 'password' | 'privateKey';

/**
 * SSH连接配置作用域
 * - global: 全局配置，存储在用户设置中，跨项目通用
 * - workspace: 工作区配置，存储在 .vscode 目录中，项目专属
 */
export type SSHScope = 'global' | 'workspace';

/**
 * SSH连接配置
 */
export interface SSHConnection {
    /** 唯一标识符 (UUID) */
    id: string;
    
    /** 连接名称 */
    name: string;
    
    /** 连接描述 */
    description?: string;
    
    /** SSH主机地址 */
    host: string;
    
    /** SSH端口（默认22） */
    port: number;
    
    /** 用户名 */
    username: string;
    
    /** 
     * 认证类型
     */
    authType: SSHAuthType;
    
    /**
     * 密码或私钥路径
     * - 当 authType 为 'password' 时，这是密钥引用 ID（存储在 SecretStorage）
     * - 当 authType 为 'privateKey' 时，这是私钥文件的绝对路径
     */
    credential: string;
    
    /**
     * 私钥密码短语（可选）
     * 仅当 authType 为 'privateKey' 且私钥需要密码时使用
     * 存储在 SecretStorage 中的引用 ID
     */
    passphrase?: string;
    
    /** 
     * 远程工作目录（可选）
     * 连接后自动切换到该目录
     */
    remoteWorkDir?: string;
    
    /**
     * 连接后自动执行的命令（可选）
     * 例如：激活特定的 conda 环境等
     */
    autoCommands?: string[];
    
    /** 
     * 配置作用域
     */
    scope: SSHScope;
    
    /** 
     * 是否启用
     */
    isActive: boolean;
    
    /** 
     * 创建时间
     */
    createdAt: number;
    
    /** 
     * 最后修改时间
     */
    updatedAt: number;
    
    /**
     * 最后使用时间（可选）
     */
    lastUsedAt?: number;
    
    /**
     * SSH附加选项（可选）
     * 例如：StrictHostKeyChecking=no, ServerAliveInterval=60等
     */
    sshOptions?: Record<string, string>;
    
    /**
     * 标签（用于分类和过滤）
     */
    tags?: string[];
}

/**
 * SSH连接分组（用于组织管理多个连接）
 */
export interface SSHGroup {
    /** 组ID */
    id: string;
    
    /** 组名称 */
    name: string;
    
    /** 组描述 */
    description?: string;
    
    /** 组内的连接ID列表 */
    connectionIds: string[];
    
    /** 组图标（可选） */
    icon?: string;
    
    /** 排序顺序 */
    order: number;
}

/**
 * SSH连接快照（用于快速恢复）
 */
export interface SSHSnapshot {
    /** 快照ID */
    id: string;
    
    /** 关联的连接ID */
    connectionId: string;
    
    /** 快照名称 */
    name: string;
    
    /** 快照创建时的工作目录 */
    workDir: string;
    
    /** 快照创建时间 */
    createdAt: number;
    
    /** 环境变量快照 */
    envVars?: Record<string, string>;
}
