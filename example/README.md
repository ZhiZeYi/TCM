# Terminal Context Manager - 功能演示

本目录提供了一个完整的示例工程，用于演示 Terminal Context Manager (TCM) 插件的核心功能。

## 快速开始

1. **打开示例工程**
   ```bash
   # 在 VS Code 中打开 example 目录
   code example/
   ```

2. **查看预设配置**
   - 打开 TCM 侧边栏（活动栏中的变量图标）
   - 在 "Profiles" 视图中可以看到 5 个预设的工作区配置

3. **启动配置终端**
   - 选择一个 Profile（如 "Node.js 开发环境"）
   - 点击 ▶️ 图标启动新终端

4. **验证环境变量**
   ```bash
   node index.js
   ```

## 目录结构

```
example/
├── .vscode/
│   ├── tcm.json    # 工作区 Profile 配置
│   └── settings.json        # VS Code 设置
├── scripts/
│   ├── check-env.js         # 环境变量检查
│   ├── demo-env.js          # 应用配置演示
│   └── secret-demo.js       # 密钥引用演示
├── .env.development         # 开发环境模板
├── .env.production          # 生产环境模板
├── .env.ai                  # AI 服务配置模板
├── .env.devops              # DevOps 配置模板
├── index.js                 # 主入口
└── package.json             # 项目配置
```

## 预设 Profile 说明

| Profile | 说明 | 主要变量 |
|---------|------|----------|
| **Node.js 开发环境** | 本地开发配置 | `NODE_ENV`, `DEBUG`, `NODE_OPTIONS` |
| **Node.js 生产环境** | 模拟生产环境 | `NODE_ENV=production`, `LOG_LEVEL` |
| **API 测试环境** | 接口测试配置 | `API_BASE_URL`, `API_KEY` (密钥引用) |
| **数据库连接** | 数据库配置 | `DB_HOST`, `DB_PASSWORD` (密钥引用) |
| **Python 虚拟环境** | Python 开发 | `PYTHONPATH`, `VIRTUAL_ENV` |

## 功能演示

### 1. 导入 .env 文件

TCM 支持从 `.env` 文件快速导入配置：

1. 在 Profiles 视图标题栏点击 📁 图标
2. 选择本目录中的任意 `.env.*` 文件
3. 输入 Profile 名称
4. 配置会自动创建

**示例文件：**
- `.env.development` - 完整的开发环境配置
- `.env.production` - 生产环境配置模板
- `.env.ai` - AI 服务 API 密钥配置
- `.env.devops` - CI/CD 和云服务配置

### 2. 密钥引用 (secretRef)

TCM 支持将敏感信息安全存储：

```bash
# 运行密钥演示脚本
node scripts/secret-demo.js
```

**使用步骤：**
1. 在 "Secrets" 视图添加密钥
2. 在 Profile 编辑器中，变量类型选择 `secretRef`
3. 值选择已保存的密钥名称

**优势：**
- 密钥存储在 OS 安全存储中
- 配置文件可安全提交到版本控制
- 团队成员可共享配置结构

### 3. 环境变量检查

验证必需的环境变量是否配置正确：

```bash
npm run env:check
```

### 4. 完整应用演示

模拟真实应用的配置加载过程：

```bash
npm run env:demo
```

### 5. 自动运行命令

部分 Profile 配置了自动运行命令，启动终端时会自动执行：

- **Node.js 开发环境**: 显示欢迎信息
- **Python 虚拟环境**: 自动激活 venv

## 变量类型

TCM 支持两种变量类型：

| 类型 | 说明 | 适用场景 |
|------|------|----------|
| `literal` | 普通文本值 | `NODE_ENV`, `API_URL` 等 |
| `secretRef` | 密钥引用 | 密码、API Key、Token 等 |

## 环境变量模式

TCM 支持两种环境变量设置模式：

| 模式 | 说明 | 适用场景 | 示例 |
|------|------|----------|------|
| `override` | 覆盖原值 | 配置变量 | `NODE_ENV=production` 完全替换 |
| `append` | 追加到原值前 | 路径变量 | `PATH=C:\tools;原PATH` 保留系统PATH |

**追加模式详解：**
```bash
# 系统原有: PATH=/usr/bin:/bin
# 配置新值: /usr/local/myapp/bin (追加模式)
# 最终结果: PATH=/usr/local/myapp/bin:/usr/bin:/bin

# 系统原有: PYTHONPATH=/usr/lib/python
# 配置新值: ./lib (追加模式)
# 最终结果: PYTHONPATH=./lib:/usr/lib/python
```

**推荐配置：**
- PATH, PYTHONPATH, CLASSPATH, NODE_PATH 等 → 使用 `append` 模式
- NODE_ENV, DEBUG, API_KEY 等 → 使用 `override` 模式（默认）

**模式测试：**
```bash
npm run mode:demo
```

查看 `profile-mode-examples.json` 了解更多配置示例。

## 配置作用域

| 作用域 | 存储位置 | 适用场景 |
|--------|----------|----------|
| `global` | 用户全局存储 | 跨项目通用配置 |
| `workspace` | `.vscode/tcm.json` | 项目专属配置 |

## 可用脚本

```bash
# 主入口演示
npm start

# 环境变量检查
npm run env:check

# 完整配置演示
npm run env:demo

# 环境变量模式演示
npm run mode:demo
```

## 更多信息

- [TCM 插件主页](../README.md)
- [完整文档](../docs/)
