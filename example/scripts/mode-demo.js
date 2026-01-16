/**
 * 环境变量模式演示脚本
 * 展示覆盖模式 vs 追加模式的区别
 * 
 * 使用方法:
 * 1. 先在系统中设置 TEST_PATH=original_value
 * 2. 创建两个 Profile:
 *    - Profile A: TEST_PATH=new_value, 模式=覆盖
 *    - Profile B: TEST_PATH=new_value, 模式=追加
 * 3. 分别应用这两个 Profile 并运行此脚本
 */

console.log('🔧 环境变量模式测试\n');
console.log('═'.repeat(70));

// 测试常见的路径变量
const pathVars = ['PATH', 'PYTHONPATH', 'CLASSPATH', 'NODE_PATH'];

console.log('\n📋 当前路径相关环境变量:\n');
pathVars.forEach(varName => {
    const value = process.env[varName];
    if (value) {
        const paths = value.split(process.platform === 'win32' ? ';' : ':');
        console.log(`${varName}:`);
        paths.forEach((p, i) => {
            console.log(`  [${i + 1}] ${p}`);
        });
        console.log('');
    } else {
        console.log(`${varName}: (未设置)\n`);
    }
});

// 测试自定义变量
console.log('═'.repeat(70));
console.log('\n🧪 模式测试变量:\n');

const testVars = [
    'TEST_PATH',      // 用于测试追加模式
    'NODE_ENV',       // 用于测试覆盖模式
    'API_KEY',        // 用于测试覆盖模式
    'DEBUG'           // 用于测试覆盖模式
];

testVars.forEach(varName => {
    const value = process.env[varName];
    console.log(`${varName} = ${value || '(未设置)'}`);
});

console.log('\n═'.repeat(70));
console.log('\n💡 测试建议:\n');
console.log('1. 覆盖模式 (Override):');
console.log('   - 适用于: NODE_ENV, API_KEY, DEBUG 等单一值变量');
console.log('   - 效果: 完全替换原有值');
console.log('   - 示例: NODE_ENV=production (无论原来是什么，都变成 production)\n');

console.log('2. 追加模式 (Append):');
console.log('   - 适用于: PATH, PYTHONPATH, CLASSPATH 等路径列表变量');
console.log('   - 效果: 新值 + 分隔符 + 原值');
console.log('   - 示例: PATH=C:\\my-tools;原PATH (Windows)');
console.log('   - 示例: PATH=/my-tools:原PATH (Linux/macOS)\n');

console.log('3. 推荐配置:');
console.log('   Profile "开发环境":');
console.log('   - PATH=/usr/local/myapp/bin (追加模式) ← 保留系统 PATH');
console.log('   - NODE_ENV=development (覆盖模式)');
console.log('   - DEBUG=true (覆盖模式)');
console.log('   - API_URL=http://localhost:3000 (覆盖模式)\n');

console.log('═'.repeat(70));
console.log('\n✅ 脚本执行完成\n');
