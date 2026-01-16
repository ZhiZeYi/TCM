/**
 * 密钥引用演示
 * 演示 TCM 的 secretRef 功能如何安全地管理敏感信息
 * 
 * 运行: node scripts/secret-demo.js
 */

console.log('🔐 TCM 密钥引用功能演示\n');
console.log('═'.repeat(60));

console.log(`
TCM 支持两种类型的环境变量:

1️⃣  literal (普通文本)
    直接存储在配置文件中，适用于非敏感信息
    例如: NODE_ENV=development

2️⃣  secretRef (密钥引用)
    值存储在 VS Code 的安全存储中 (SecretStorage)
    配置中只保存引用 ID，不暴露实际值
    适用于: API 密钥、数据库密码、访问令牌等

`);

console.log('─'.repeat(60));
console.log('\n📋 密钥使用场景示例:\n');

const secretScenarios = [
    {
        name: '数据库密码',
        key: 'DB_PASSWORD',
        example: 'super-secret-password-123',
        why: '数据库凭证不应明文存储在项目文件中'
    },
    {
        name: 'API 密钥',
        key: 'OPENAI_API_KEY',
        example: 'sk-xxxxxxxxxxxxxxxx',
        why: 'API 密钥可能被计费，泄露会造成经济损失'
    },
    {
        name: 'JWT 密钥',
        key: 'JWT_SECRET',
        example: 'your-256-bit-secret',
        why: 'JWT 签名密钥泄露会导致认证系统被攻破'
    },
    {
        name: 'OAuth 凭证',
        key: 'GITHUB_TOKEN',
        example: 'ghp_xxxxxxxxxxxx',
        why: 'OAuth 令牌可以访问用户账户资源'
    },
    {
        name: '云服务凭证',
        key: 'AWS_SECRET_ACCESS_KEY',
        example: 'wJalrXUtnFEMI/K7MDENG...',
        why: '云凭证泄露可能导致资源被滥用'
    }
];

secretScenarios.forEach((scenario, index) => {
    console.log(`${index + 1}. ${scenario.name}`);
    console.log(`   变量名: ${scenario.key}`);
    console.log(`   示例值: ${maskValue(scenario.example)}`);
    console.log(`   使用密钥引用的原因: ${scenario.why}`);
    console.log('');
});

console.log('─'.repeat(60));
console.log('\n🛡️ TCM SecretRef 的安全优势:\n');

const advantages = [
    '密钥存储在操作系统的安全存储中 (Windows Credential Manager / macOS Keychain)',
    '配置文件可以安全地提交到版本控制',
    '团队成员可以共享配置结构，各自配置自己的密钥',
    '密钥变更不需要修改配置文件',
    '支持使用统计和过期提醒'
];

advantages.forEach((adv, i) => {
    console.log(`   ✅ ${adv}`);
});

console.log('\n');
console.log('─'.repeat(60));
console.log('\n📝 如何使用 SecretRef:\n');

console.log(`
1. 在 TCM 侧边栏的 "Secrets" 视图中添加密钥
   - 点击 + 按钮
   - 输入名称和密钥值
   - 密钥会安全存储

2. 在 Profile 编辑器中:
   - 添加环境变量
   - 类型选择 "secretRef"  
   - 值选择已保存的密钥名称

3. 使用该 Profile 启动终端时:
   - TCM 会自动从安全存储中获取密钥值
   - 注入到终端环境变量中
   - 密钥永不写入任何配置文件
`);

// 检查当前环境中是否有可能是密钥的变量
console.log('─'.repeat(60));
console.log('\n🔍 当前环境密钥检测:\n');

const potentialSecrets = Object.keys(process.env).filter(key => 
    key.includes('KEY') || 
    key.includes('SECRET') || 
    key.includes('PASSWORD') ||
    key.includes('TOKEN') ||
    key.includes('CREDENTIAL')
);

if (potentialSecrets.length > 0) {
    console.log('   检测到以下可能是密钥的环境变量:');
    potentialSecrets.forEach(key => {
        console.log(`   • ${key} = ${maskValue(process.env[key])}`);
    });
    console.log('\n   💡 这些变量建议使用 TCM 的 secretRef 类型管理');
} else {
    console.log('   未检测到密钥类型的环境变量');
}

console.log('\n');

function maskValue(v) {
    if (!v || v.length < 8) return '****';
    return v.substring(0, 4) + '*'.repeat(Math.min(v.length - 8, 8)) + v.substring(v.length - 4);
}
