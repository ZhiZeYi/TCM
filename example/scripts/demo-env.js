/**
 * 环境变量演示脚本
 * 模拟一个完整应用的环境变量使用场景
 * 
 * 运行: npm run env:demo
 */

console.log('🎭 TCM 环境变量演示\n');
console.log('此脚本模拟一个完整应用如何使用环境变量\n');
console.log('═'.repeat(60));

// 模拟配置加载
class Config {
    constructor() {
        this.env = process.env.NODE_ENV || 'development';
        this.appName = process.env.APP_NAME || 'Demo App';
        this.debug = process.env.DEBUG === 'true' || process.env.APP_DEBUG === 'true';
        this.logLevel = process.env.LOG_LEVEL || 'info';
    }
    
    get isDevelopment() {
        return this.env === 'development';
    }
    
    get isProduction() {
        return this.env === 'production';
    }
}

// 模拟数据库配置
class DatabaseConfig {
    constructor() {
        this.host = process.env.DB_HOST || 'localhost';
        this.port = parseInt(process.env.DB_PORT || '5432');
        this.database = process.env.DB_DATABASE || process.env.DB_NAME || 'myapp';
        this.user = process.env.DB_USER || process.env.DB_USERNAME || 'postgres';
        this.password = process.env.DB_PASSWORD;
    }
    
    getConnectionString() {
        const auth = this.password ? `${this.user}:***@` : `${this.user}@`;
        return `postgresql://${auth}${this.host}:${this.port}/${this.database}`;
    }
}

// 模拟 API 配置
class ApiConfig {
    constructor() {
        this.baseUrl = process.env.API_BASE_URL || 'http://localhost:3000/api';
        this.timeout = parseInt(process.env.API_TIMEOUT || '30000');
        this.apiKey = process.env.API_KEY;
    }
    
    hasCredentials() {
        return !!this.apiKey;
    }
}

// 模拟 AI 服务配置
class AIConfig {
    constructor() {
        this.openaiKey = process.env.OPENAI_API_KEY;
        this.anthropicKey = process.env.ANTHROPIC_API_KEY;
        this.googleKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    }
    
    getAvailableProviders() {
        const providers = [];
        if (this.openaiKey) providers.push('OpenAI');
        if (this.anthropicKey) providers.push('Anthropic');
        if (this.googleKey) providers.push('Google AI');
        return providers;
    }
}

// 实例化配置
const config = new Config();
const dbConfig = new DatabaseConfig();
const apiConfig = new ApiConfig();
const aiConfig = new AIConfig();

// 输出演示
console.log('\n📦 应用配置');
console.log('─'.repeat(40));
console.log(`   应用名称: ${config.appName}`);
console.log(`   运行环境: ${config.env} ${config.isDevelopment ? '(开发)' : config.isProduction ? '(生产)' : ''}`);
console.log(`   调试模式: ${config.debug ? '开启' : '关闭'}`);
console.log(`   日志级别: ${config.logLevel}`);

console.log('\n🗄️ 数据库配置');
console.log('─'.repeat(40));
console.log(`   连接字符串: ${dbConfig.getConnectionString()}`);
console.log(`   主机: ${dbConfig.host}`);
console.log(`   端口: ${dbConfig.port}`);
console.log(`   数据库: ${dbConfig.database}`);
console.log(`   用户: ${dbConfig.user}`);
console.log(`   密码: ${dbConfig.password ? '已配置 ✓' : '未配置 ⚠️'}`);

console.log('\n🌐 API 配置');
console.log('─'.repeat(40));
console.log(`   基础 URL: ${apiConfig.baseUrl}`);
console.log(`   超时时间: ${apiConfig.timeout}ms`);
console.log(`   认证: ${apiConfig.hasCredentials() ? '已配置 ✓' : '未配置 ⚠️'}`);

console.log('\n🤖 AI 服务配置');
console.log('─'.repeat(40));
const providers = aiConfig.getAvailableProviders();
if (providers.length > 0) {
    console.log(`   可用服务: ${providers.join(', ')}`);
} else {
    console.log('   可用服务: 无 (未配置 API 密钥)');
}

// 模拟启动检查
console.log('\n');
console.log('═'.repeat(60));
console.log('\n🚀 启动检查');
console.log('─'.repeat(40));

const checks = [
    { name: '运行环境', pass: !!config.env },
    { name: '数据库连接', pass: !!(dbConfig.host && dbConfig.database) },
    { name: 'API 配置', pass: !!apiConfig.baseUrl },
];

let allPassed = true;
checks.forEach(check => {
    const status = check.pass ? '✅' : '❌';
    console.log(`   ${status} ${check.name}`);
    if (!check.pass) allPassed = false;
});

console.log('\n');
if (allPassed) {
    console.log('✨ 应用配置验证通过，可以启动!');
} else {
    console.log('⚠️ 部分配置缺失，请使用 TCM 配置环境变量');
}

console.log('\n💡 小贴士:');
console.log('   - 使用 TCM 的 "Import .env File" 功能快速导入配置');
console.log('   - 敏感信息（如密码、API 密钥）建议使用 TCM 的 Secrets 功能');
console.log('   - 不同环境可以创建不同的 Profile，一键切换');
console.log('');
