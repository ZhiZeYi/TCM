/**
 * TCM 功能演示 - 主入口
 * 
 * 使用方法：
 * 1. 在 VS Code 中打开 example 目录
 * 2. 安装 Terminal Context Manager 插件
 * 3. 在侧边栏选择一个 Profile，点击启动终端
 * 4. 在终端中运行: node index.js
 */

console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║       Terminal Context Manager - 功能演示                    ║');
console.log('╚══════════════════════════════════════════════════════════════╝');
console.log('');

// 检测当前环境
const env = process.env;

console.log('📋 当前环境变量检测:');
console.log('─'.repeat(60));

// 常见环境变量检测
const envVarsToCheck = [
    { key: 'NODE_ENV', desc: '运行环境' },
    { key: 'APP_NAME', desc: '应用名称' },
    { key: 'DEBUG', desc: '调试模式' },
    { key: 'LOG_LEVEL', desc: '日志级别' },
    { key: 'API_BASE_URL', desc: 'API 地址' },
    { key: 'DB_HOST', desc: '数据库主机' },
    { key: 'DB_DATABASE', desc: '数据库名' },
    { key: 'OPENAI_API_KEY', desc: 'OpenAI 密钥' },
    { key: 'AWS_DEFAULT_REGION', desc: 'AWS 区域' },
];

let foundCount = 0;

envVarsToCheck.forEach(({ key, desc }) => {
    const value = env[key];
    if (value) {
        foundCount++;
        // 对敏感信息进行脱敏显示
        const displayValue = key.includes('KEY') || key.includes('SECRET') || key.includes('PASSWORD')
            ? maskSensitive(value)
            : value;
        console.log(`  ✅ ${key.padEnd(20)} = ${displayValue}`);
        console.log(`     └─ ${desc}`);
    }
});

if (foundCount === 0) {
    console.log('  ⚠️  未检测到 TCM 配置的环境变量');
    console.log('');
    console.log('  💡 提示: 请使用 TCM 插件启动终端:');
    console.log('     1. 打开 TCM 侧边栏 (活动栏中的变量图标)');
    console.log('     2. 选择一个 Profile');
    console.log('     3. 点击 ▶️ 图标启动终端');
    console.log('     4. 重新运行此脚本');
}

console.log('');
console.log('─'.repeat(60));
console.log(`📊 共检测到 ${foundCount} 个 TCM 配置的环境变量`);
console.log('');

// 显示 Node.js 环境信息
console.log('🔧 Node.js 环境:');
console.log(`   Node 版本: ${process.version}`);
console.log(`   平台: ${process.platform}`);
console.log(`   架构: ${process.arch}`);

if (env.NODE_OPTIONS) {
    console.log(`   NODE_OPTIONS: ${env.NODE_OPTIONS}`);
}

console.log('');

/**
 * 脱敏显示敏感信息
 */
function maskSensitive(value) {
    if (!value || value.length < 8) {
        return '****';
    }
    return value.substring(0, 4) + '****' + value.substring(value.length - 4);
}
