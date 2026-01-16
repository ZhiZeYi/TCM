/**
 * 密钥相关数据模型
 */

/**
 * 密钥条目元数据
 * 实际密钥值存储在 VS Code SecretStorage 中
 * 此接口只包含元数据，存储在 settings.json 中
 */
export interface SecretEntry {
    /** 唯一标识符 (UUID) */
    id: string;
    
    /** 显示名称（如 "GitHub Token", "OpenAI API Key"） */
    name: string;
    
    /** 用途说明（如 "用于访问 GitHub API"） */
    description?: string;
    
    /** 创建时间戳 */
    createdAt: number;
    
    /** 最后使用时间戳（可选） */
    lastUsed?: number;
    
    /** 使用次数统计（可选） */
    usageCount?: number;
}

/**
 * 密钥存储配置键
 */
export const SECRET_CONFIG_KEY = 'tcm.secretMetadata';

/**
 * 密钥存储前缀（用于 SecretStorage）
 */
export const SECRET_STORAGE_PREFIX = 'tcm.secret.';
