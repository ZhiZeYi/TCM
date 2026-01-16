/**
 * 终端启动器服务
 * 负责创建终端并注入环境变量
 */

import * as vscode from 'vscode';
import { TerminalProfile, EnvVarItem } from '../models';
import { SecretManager } from './SecretManager';

/**
 * TerminalLauncher 类
 * 管理终端创建和环境变量注入
 */
export class TerminalLauncher {
    constructor(private secretManager: SecretManager) {}

    /**
     * 启动新终端并应用配置
     * @param profile 配置对象
     * @returns 创建的终端实例
     */
    async launch(profile: TerminalProfile): Promise<vscode.Terminal> {
        // 1. 构建环境变量对象
        const env = await this.buildEnvironment(profile.variables);
        
        // 2. 合并系统环境变量
        const mergedEnv = { ...process.env, ...env };
        
        // 3. 创建终端
        const terminal = vscode.window.createTerminal({
            name: profile.name,
            iconPath: profile.icon ? new vscode.ThemeIcon(profile.icon) : undefined,
            color: profile.color ? new vscode.ThemeColor(profile.color) : undefined,
            env: mergedEnv
        });
        
        // 4. 显示终端
        terminal.show();
        
        // 5. 自动执行命令（如果配置了）
        if (profile.autoRun) {
            const command = this.getAutoRunCommand(profile.autoRun);
            if (command) {
                await this.waitForTerminalReady(terminal);
                terminal.sendText(command);
            }
        }
        
        return terminal;
    }

    /**
     * 应用配置到现有终端
     * @param profile 配置对象
     * @param terminal 目标终端（默认为活动终端）
     */
    async applyToExisting(profile: TerminalProfile, terminal?: vscode.Terminal): Promise<void> {
        const targetTerminal = terminal || vscode.window.activeTerminal;
        
        if (!targetTerminal) {
            throw new Error('No active terminal found');
        }

        // 检测终端的 shell 类型
        const shellType = this.detectShellType(targetTerminal);
        const isPowerShellLike = shellType === 'powershell';
        const separator = isPowerShellLike ? ';' : ':';

        // 直接处理每个变量，支持覆盖/继承模式
        for (const item of profile.variables) {
            if (!item.isActive) {
                continue;
            }
            
            let newValue: string | undefined;
            
            if (item.type === 'literal') {
                newValue = item.value;
            } else if (item.type === 'secretRef') {
                const secretValue = await this.secretManager.get(item.value);
                if (secretValue) {
                    newValue = secretValue;
                } else {
                    console.warn(`[TerminalLauncher] Secret not found: ${item.value} for variable ${item.key}`);
                    continue;
                }
            }
            
            if (newValue === undefined) {
                continue;
            }
            
            const mode = item.mode || 'override';
            let command: string;
            
            if (mode === 'prepend') {
                // 前置模式：将新值添加到现有值前面（新值优先级更高）
                if (isPowerShellLike) {
                    // PowerShell: $env:PATH="new;$env:PATH"
                    command = `$env:${item.key}="${newValue}${separator}$env:${item.key}"`;
                } else {
                    // Bash/Zsh/sh: export PATH="new:$PATH"
                    command = `export ${item.key}="${newValue}${separator}$${item.key}"`;
                }
            } else if (mode === 'append') {
                // 追加模式：将新值添加到现有值后面
                if (isPowerShellLike) {
                    // PowerShell: $env:PATH="$env:PATH;new"
                    command = `$env:${item.key}="$env:${item.key}${separator}${newValue}"`;
                } else {
                    // Bash/Zsh/sh: export PATH="$PATH:new"
                    command = `export ${item.key}="$${item.key}${separator}${newValue}"`;
                }
            } else {
                // 覆盖模式：直接设置新值
                if (isPowerShellLike) {
                    command = `$env:${item.key}="${newValue}"`;
                } else {
                    command = `export ${item.key}="${newValue}"`;
                }
            }
            
            targetTerminal.sendText(command);
        }
    }

    /**
     * 检测终端的 shell 类型
     * 使用 VS Code 的 terminal.state.shell API 检测实际运行的 shell
     * @param terminal 目标终端
     * @returns 'powershell' | 'cmd' | 'unix' 
     */
    private detectShellType(terminal: vscode.Terminal): 'powershell' | 'cmd' | 'unix' {
        // SSH 终端（通过 SSHLauncher 创建）通常连接到 Linux/Unix 服务器
        // 终端名称格式为 "SSH: <connection-name>"
        if (terminal.name.startsWith('SSH:')) {
            return 'unix';
        }

        // VS Code 提供的 shell 类型检测
        const shellName = terminal.state?.shell?.toLowerCase();
        
        if (shellName) {
            // PowerShell 类型 (pwsh, powershell)
            if (shellName === 'pwsh' || shellName.includes('powershell')) {
                return 'powershell';
            }
            // CMD 类型
            if (shellName === 'cmd') {
                return 'cmd';
            }
            // Unix-like shells (bash, zsh, sh, fish, ksh, csh, etc.)
            if (['bash', 'zsh', 'sh', 'fish', 'ksh', 'csh', 'wsl', 'gitbash'].includes(shellName)) {
                return 'unix';
            }
        }
        
        // 如果无法检测，根据操作系统推断
        // Windows 默认使用 PowerShell，其他系统使用 Unix shell
        return process.platform === 'win32' ? 'powershell' : 'unix';
    }

    /**
     * 构建环境变量对象
     * 处理普通变量和密钥引用，支持覆盖/继承模式
     * @private
     */
    private async buildEnvironment(variables: EnvVarItem[]): Promise<{ [key: string]: string }> {
        const env: { [key: string]: string } = {};
        const separator = process.platform === 'win32' ? ';' : ':';
        
        for (const item of variables) {
            // 跳过未激活的变量
            if (!item.isActive) {
                continue;
            }
            
            let newValue: string | undefined;
            
            if (item.type === 'literal') {
                // 普通文本，直接使用
                newValue = item.value;
            } else if (item.type === 'secretRef') {
                // 密钥引用，需要解密
                const secretValue = await this.secretManager.get(item.value);
                if (secretValue) {
                    newValue = secretValue;
                } else {
                    console.warn(`[TerminalLauncher] Secret not found: ${item.value} for variable ${item.key}`);
                    // 跳过未找到的密钥
                    continue;
                }
            }
            
            if (newValue === undefined) {
                continue;
            }
            
            // 处理模式：覆盖 / 前置 / 追加
            const mode = item.mode || 'override'; // 默认为覆盖模式
            
            if (mode === 'prepend') {
                // 前置模式：将新值添加到原有系统环境变量前面
                const existingValue = process.env[item.key];
                if (existingValue) {
                    env[item.key] = `${newValue}${separator}${existingValue}`;
                } else {
                    env[item.key] = newValue;
                }
            } else if (mode === 'append') {
                // 追加模式：将新值添加到原有系统环境变量后面
                const existingValue = process.env[item.key];
                if (existingValue) {
                    env[item.key] = `${existingValue}${separator}${newValue}`;
                } else {
                    env[item.key] = newValue;
                }
            } else {
                // 覆盖模式：直接使用新值
                env[item.key] = newValue;
            }
        }
        
        return env;
    }

    /**
     * 获取适配当前平台的自动运行命令
     * @private
     */
    private getAutoRunCommand(autoRun: TerminalProfile['autoRun']): string | undefined {
        if (!autoRun) {
            return undefined;
        }
        
        const platform = process.platform;
        
        if (platform === 'win32' && autoRun.windows) {
            return autoRun.windows;
        } else if (platform === 'darwin' && autoRun.mac) {
            return autoRun.mac;
        } else if (platform === 'linux' && autoRun.linux) {
            return autoRun.linux;
        }
        
        return autoRun.command;
    }

    /**
     * 等待终端就绪
     * @private
     */
    private async waitForTerminalReady(terminal: vscode.Terminal): Promise<void> {
        // 简单延迟等待终端初始化
        await new Promise(resolve => setTimeout(resolve, 500));
    }
}
