/**
 * 常用环境变量配置字典
 * 支持从远程仓库获取，并回退到内置数据
 */

export interface EnvVarTemplate {
    key: string;
    description: string;
    example?: string;
    category: string;
    platform?: 'windows' | 'linux' | 'macos' | 'all';
    values?: string[];
    sensitive?: boolean;
}

/**
 * 内置环境变量字典（离线回退）
 */
export const COMMON_ENV_VARS: EnvVarTemplate[] = [
    // 代理配置
    {
        key: 'http_proxy',
        description: 'HTTP 代理服务器地址',
        example: 'http://127.0.0.1:7890',
        category: 'Proxy',
        platform: 'all'
    },
    {
        key: 'https_proxy',
        description: 'HTTPS 代理服务器地址',
        example: 'http://127.0.0.1:7890',
        category: 'Proxy',
        platform: 'all'
    },
    {
        key: 'HTTP_PROXY',
        description: 'HTTP 代理服务器地址（大写）',
        example: 'http://127.0.0.1:7890',
        category: 'Proxy',
        platform: 'all'
    },
    {
        key: 'HTTPS_PROXY',
        description: 'HTTPS 代理服务器地址（大写）',
        example: 'http://127.0.0.1:7890',
        category: 'Proxy',
        platform: 'all'
    },
    {
        key: 'no_proxy',
        description: '不使用代理的地址列表',
        example: 'localhost,127.0.0.1,.local',
        category: 'Proxy',
        platform: 'all'
    },
    {
        key: 'NO_PROXY',
        description: '不使用代理的地址列表（大写）',
        example: 'localhost,127.0.0.1,.local',
        category: 'Proxy',
        platform: 'all'
    },

    // Node.js 相关
    {
        key: 'NODE_ENV',
        description: 'Node.js 运行环境',
        example: 'development',
        category: 'Node.js',
        platform: 'all'
    },
    {
        key: 'NODE_OPTIONS',
        description: 'Node.js 启动参数',
        example: '--max-old-space-size=4096',
        category: 'Node.js',
        platform: 'all'
    },
    {
        key: 'NPM_CONFIG_REGISTRY',
        description: 'npm 镜像源地址',
        example: 'https://registry.npmmirror.com',
        category: 'Node.js',
        platform: 'all'
    },
    {
        key: 'YARN_REGISTRY',
        description: 'Yarn 镜像源地址',
        example: 'https://registry.npmmirror.com',
        category: 'Node.js',
        platform: 'all'
    },

    // Python 相关
    {
        key: 'PYTHONPATH',
        description: 'Python 模块搜索路径',
        example: '/path/to/your/modules',
        category: 'Python',
        platform: 'all'
    },
    {
        key: 'PIP_INDEX_URL',
        description: 'pip 镜像源地址',
        example: 'https://pypi.tuna.tsinghua.edu.cn/simple',
        category: 'Python',
        platform: 'all'
    },
    {
        key: 'VIRTUAL_ENV',
        description: 'Python 虚拟环境路径',
        example: '/path/to/venv',
        category: 'Python',
        platform: 'all'
    },

    // Java 相关
    {
        key: 'JAVA_HOME',
        description: 'Java 安装目录',
        example: 'C:\\Program Files\\Java\\jdk-17',
        category: 'Java',
        platform: 'windows'
    },
    {
        key: 'JAVA_HOME',
        description: 'Java 安装目录',
        example: '/usr/lib/jvm/java-17-openjdk',
        category: 'Java',
        platform: 'linux'
    },
    {
        key: 'MAVEN_OPTS',
        description: 'Maven 运行参数',
        example: '-Xmx2048m -Xms1024m',
        category: 'Java',
        platform: 'all'
    },
    {
        key: 'GRADLE_OPTS',
        description: 'Gradle 运行参数',
        example: '-Xmx2048m -Dfile.encoding=UTF-8',
        category: 'Java',
        platform: 'all'
    },

    // Go 相关
    {
        key: 'GOPATH',
        description: 'Go 工作空间路径',
        example: 'C:\\Users\\YourName\\go',
        category: 'Go',
        platform: 'windows'
    },
    {
        key: 'GOPATH',
        description: 'Go 工作空间路径',
        example: '/home/yourname/go',
        category: 'Go',
        platform: 'linux'
    },
    {
        key: 'GOPROXY',
        description: 'Go 模块代理',
        example: 'https://goproxy.cn,direct',
        category: 'Go',
        platform: 'all'
    },
    {
        key: 'GO111MODULE',
        description: 'Go Modules 开关',
        example: 'on',
        category: 'Go',
        platform: 'all'
    },

    // Docker 相关
    {
        key: 'DOCKER_HOST',
        description: 'Docker 守护进程地址',
        example: 'tcp://localhost:2375',
        category: 'Docker',
        platform: 'all'
    },
    {
        key: 'DOCKER_BUILDKIT',
        description: '启用 Docker BuildKit',
        example: '1',
        category: 'Docker',
        platform: 'all'
    },
    {
        key: 'COMPOSE_PROJECT_NAME',
        description: 'Docker Compose 项目名称',
        example: 'my-project',
        category: 'Docker',
        platform: 'all'
    },

    // Git 相关
    {
        key: 'GIT_SSH_COMMAND',
        description: 'Git SSH 命令',
        example: 'ssh -i ~/.ssh/id_rsa',
        category: 'Git',
        platform: 'all'
    },
    {
        key: 'GIT_AUTHOR_NAME',
        description: 'Git 提交作者名',
        example: 'Your Name',
        category: 'Git',
        platform: 'all'
    },
    {
        key: 'GIT_AUTHOR_EMAIL',
        description: 'Git 提交作者邮箱',
        example: 'your.email@example.com',
        category: 'Git',
        platform: 'all'
    },

    // 编译工具相关
    {
        key: 'CC',
        description: 'C 编译器',
        example: 'gcc',
        category: 'Build Tools',
        platform: 'all'
    },
    {
        key: 'CXX',
        description: 'C++ 编译器',
        example: 'g++',
        category: 'Build Tools',
        platform: 'all'
    },
    {
        key: 'CMAKE_PREFIX_PATH',
        description: 'CMake 查找路径',
        example: '/usr/local',
        category: 'Build Tools',
        platform: 'all'
    },

    // 系统相关
    {
        key: 'PATH',
        description: '可执行文件搜索路径',
        example: 'C:\\tools\\bin;%PATH%',
        category: 'System',
        platform: 'windows'
    },
    {
        key: 'PATH',
        description: '可执行文件搜索路径',
        example: '/usr/local/bin:$PATH',
        category: 'System',
        platform: 'linux'
    },
    {
        key: 'LD_LIBRARY_PATH',
        description: '动态库搜索路径',
        example: '/usr/local/lib:$LD_LIBRARY_PATH',
        category: 'System',
        platform: 'linux'
    },
    {
        key: 'DYLD_LIBRARY_PATH',
        description: '动态库搜索路径',
        example: '/usr/local/lib:$DYLD_LIBRARY_PATH',
        category: 'System',
        platform: 'macos'
    },
    {
        key: 'TEMP',
        description: '临时文件目录',
        example: 'C:\\Temp',
        category: 'System',
        platform: 'windows'
    },
    {
        key: 'TMP',
        description: '临时文件目录',
        example: 'C:\\Temp',
        category: 'System',
        platform: 'windows'
    },
    {
        key: 'HOME',
        description: '用户主目录',
        example: '/home/username',
        category: 'System',
        platform: 'linux'
    },
    {
        key: 'USER',
        description: '当前用户名',
        example: 'username',
        category: 'System',
        platform: 'all'
    },

    // 数据库相关
    {
        key: 'DATABASE_URL',
        description: '数据库连接 URL',
        example: 'postgresql://user:pass@localhost:5432/dbname',
        category: 'Database',
        platform: 'all'
    },
    {
        key: 'MYSQL_HOST',
        description: 'MySQL 主机地址',
        example: 'localhost',
        category: 'Database',
        platform: 'all'
    },
    {
        key: 'MYSQL_PORT',
        description: 'MySQL 端口',
        example: '3306',
        category: 'Database',
        platform: 'all'
    },
    {
        key: 'REDIS_URL',
        description: 'Redis 连接 URL',
        example: 'redis://localhost:6379',
        category: 'Database',
        platform: 'all'
    },

    // 云服务相关
    {
        key: 'AWS_ACCESS_KEY_ID',
        description: 'AWS 访问密钥 ID',
        example: 'AKIAIOSFODNN7EXAMPLE',
        category: 'Cloud',
        platform: 'all'
    },
    {
        key: 'AWS_SECRET_ACCESS_KEY',
        description: 'AWS 访问密钥',
        example: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
        category: 'Cloud',
        platform: 'all'
    },
    {
        key: 'AWS_REGION',
        description: 'AWS 区域',
        example: 'us-east-1',
        category: 'Cloud',
        platform: 'all'
    },
    {
        key: 'AZURE_STORAGE_CONNECTION_STRING',
        description: 'Azure 存储连接字符串',
        example: 'DefaultEndpointsProtocol=https;...',
        category: 'Cloud',
        platform: 'all'
    },

    // Web 开发相关
    {
        key: 'PORT',
        description: '服务端口',
        example: '3000',
        category: 'Web',
        platform: 'all'
    },
    {
        key: 'HOST',
        description: '服务主机地址',
        example: '0.0.0.0',
        category: 'Web',
        platform: 'all'
    },
    {
        key: 'API_URL',
        description: 'API 接口地址',
        example: 'https://api.example.com',
        category: 'Web',
        platform: 'all'
    },
    {
        key: 'DEBUG',
        description: '调试模式开关',
        example: 'true',
        category: 'Web',
        platform: 'all'
    },
    {
        key: 'LOG_LEVEL',
        description: '日志级别',
        example: 'info',
        category: 'Web',
        platform: 'all'
    }
];

/**
 * 根据关键字搜索环境变量模板
 * @param keyword 搜索关键字
 * @returns 匹配的环境变量模板列表
 */
export function searchEnvVars(keyword: string): EnvVarTemplate[] {
    const lowerKeyword = keyword.toLowerCase();
    return COMMON_ENV_VARS.filter(env => 
        env.key.toLowerCase().includes(lowerKeyword) ||
        env.description.toLowerCase().includes(lowerKeyword) ||
        env.category.toLowerCase().includes(lowerKeyword)
    );
}

/**
 * 获取指定平台的环境变量
 * @param platform 平台
 * @returns 环境变量模板列表
 */
export function getEnvVarsByPlatform(platform: 'windows' | 'linux' | 'macos'): EnvVarTemplate[] {
    return COMMON_ENV_VARS.filter(env => 
        env.platform === 'all' || env.platform === platform
    );
}

/**
 * 按分类获取环境变量
 * @returns 分类后的环境变量字典
 */
export function getEnvVarsByCategory(): Record<string, EnvVarTemplate[]> {
    const categories: Record<string, EnvVarTemplate[]> = {};
    COMMON_ENV_VARS.forEach(env => {
        if (!categories[env.category]) {
            categories[env.category] = [];
        }
        categories[env.category].push(env);
    });
    return categories;
}
