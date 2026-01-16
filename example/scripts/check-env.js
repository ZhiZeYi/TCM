/**
 * 环境变量检查脚本
 * 演示如何验证必需的环境变量是否已配置
 * 
 * 运行: npm run env:check
 */

console.log('🔍 环境变量配置检查\n');

// 定义必需的环境变量及其验证规则
const requiredEnvVars = {
    // 基础配置
    NODE_ENV: {
        required: true,
        description: '运行环境',
        validate: (v) => ['development', 'production', 'test'].includes(v),
        hint: '有效值: development, production, test'
    },
    
    // 数据库配置
    DB_HOST: {
        required: true,
        description: '数据库主机地址',
        validate: (v) => v && v.length > 0,
        hint: '例如: localhost 或 db.example.com'
    },
    DB_PORT: {
        required: true,
        description: '数据库端口',
        validate: (v) => /^\d+$/.test(v) && parseInt(v) > 0 && parseInt(v) < 65536,
        hint: '有效端口号: 1-65535'
    },
    DB_DATABASE: {
        required: true,
        description: '数据库名称',
        validate: (v) => v && v.length > 0,
        hint: '数据库实例名称'
    },
    DB_PASSWORD: {
        required: false,
        description: '数据库密码',
        validate: (v) => v && v.length >= 8,
        hint: '密码长度至少 8 位',
        sensitive: true
    },

    // API 配置
    API_BASE_URL: {
        required: false,
        description: 'API 基础 URL',
        validate: (v) => /^https?:\/\/.+/.test(v),
        hint: '必须以 http:// 或 https:// 开头'
    },
    API_KEY: {
        required: false,
        description: 'API 密钥',
        validate: (v) => v && v.length >= 16,
        hint: '密钥长度至少 16 位',
        sensitive: true
    }
};

let passed = 0;
let failed = 0;
let warnings = 0;

Object.entries(requiredEnvVars).forEach(([key, config]) => {
    const value = process.env[key];
    const exists = value !== undefined && value !== '';
    
    let status = '';
    let message = '';
    
    if (!exists) {
        if (config.required) {
            status = '❌ 缺失';
            failed++;
        } else {
            status = '⚠️ 未设置';
            warnings++;
        }
        message = `${config.hint}`;
    } else if (config.validate && !config.validate(value)) {
        status = '❌ 无效';
        failed++;
        message = `${config.hint}`;
    } else {
        status = '✅ 正常';
        passed++;
        message = config.sensitive ? maskValue(value) : value;
    }
    
    console.log(`${status} ${key}`);
    console.log(`   ${config.description}`);
    console.log(`   └─ ${message}`);
    console.log('');
});

// 汇总
console.log('═'.repeat(50));
console.log(`📊 检查结果: ${passed} 通过 | ${failed} 失败 | ${warnings} 警告`);

if (failed > 0) {
    console.log('\n💡 提示: 使用 TCM 插件配置缺失的环境变量');
    console.log('   1. 打开 TCM 侧边栏');
    console.log('   2. 创建或编辑 Profile');
    console.log('   3. 添加所需的环境变量');
    console.log('   4. 使用该 Profile 启动终端');
    process.exit(1);
} else {
    console.log('\n✨ 所有必需的环境变量均已正确配置!');
    process.exit(0);
}

function maskValue(v) {
    if (!v || v.length < 8) return '****';
    return v.substring(0, 3) + '****' + v.substring(v.length - 3);
}
