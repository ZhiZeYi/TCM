/**
 * SSHLauncher - 启动SSH连接到终端
 * 支持密码认证和私钥认证
 */

import * as vscode from 'vscode';
import { SSHConnection } from '../models/SSHConnection';
import { SecretManager } from './SecretManager';
import * as os from 'os';

export class SSHLauncher {
    constructor(private secretManager: SecretManager) {}

    /**
     * 连接到SSH服务器
     */
    public async connect(connection: SSHConnection): Promise<vscode.Terminal> {
        // Resolve password from SecretStorage if needed
        let credential = connection.credential;
        let passphrase: string | undefined;

        if (connection.authType === 'password') {
            // Get password from secret storage
            const secret = await this.secretManager.get(connection.credential);
            if (!secret) {
                throw new Error(`Password secret not found: ${connection.credential}`);
            }
            credential = secret;
        }

        // Get passphrase if provided
        if (connection.passphrase) {
            const passphraseSecret = await this.secretManager.get(connection.passphrase);
            if (passphraseSecret) {
                passphrase = passphraseSecret;
            }
        }

        // Build SSH command
        const sshCommand = this.buildSSHCommand(connection, credential, passphrase);

        // Create terminal with SSH command
        const terminal = vscode.window.createTerminal({
            name: `SSH: ${connection.name}`,
            message: `Connecting to ${connection.username}@${connection.host}...`
        });

        terminal.show();

        // Execute SSH command
        if (connection.authType === 'password') {
            // For password auth, we need to use sshpass or expect
            await this.connectWithPassword(terminal, connection, credential);
        } else {
            // For key auth, direct SSH command
            terminal.sendText(sshCommand, true);
        }

        // Execute post-connection commands
        if (connection.remoteWorkDir) {
            terminal.sendText(`cd ${connection.remoteWorkDir}`, true);
        }

        if (connection.autoCommands && connection.autoCommands.length > 0) {
            for (const cmd of connection.autoCommands) {
                terminal.sendText(cmd, true);
            }
        }

        return terminal;
    }

    /**
     * Build SSH command
     */
    private buildSSHCommand(
        connection: SSHConnection,
        credential: string,
        passphrase?: string
    ): string {
        const parts: string[] = ['ssh'];

        // Add port
        if (connection.port && connection.port !== 22) {
            parts.push('-p', connection.port.toString());
        }

        // Add SSH options
        if (connection.sshOptions) {
            for (const [key, value] of Object.entries(connection.sshOptions)) {
                parts.push('-o', `${key}=${value}`);
            }
        }

        // Add private key if using key authentication
        if (connection.authType === 'privateKey') {
            parts.push('-i', this.quoteIfNeeded(credential));
        }

        // Add user@host
        parts.push(`${connection.username}@${connection.host}`);

        return parts.join(' ');
    }

    /**
     * Connect with password authentication
     * On Windows, we'll use a different approach since sshpass is not available
     */
    private async connectWithPassword(
        terminal: vscode.Terminal,
        connection: SSHConnection,
        password: string
    ): Promise<void> {
        const platform = os.platform();

        if (platform === 'win32') {
            // On Windows, show a message that password auth requires manual input
            // Or use Plink (PuTTY) if available
            await this.connectPasswordWindows(terminal, connection, password);
        } else {
            // On Unix-like systems, try to use sshpass if available
            await this.connectPasswordUnix(terminal, connection, password);
        }
    }

    /**
     * Connect with password on Windows
     */
    private async connectPasswordWindows(
        terminal: vscode.Terminal,
        connection: SSHConnection,
        password: string
    ): Promise<void> {
        // Check if plink is available
        const usePlink = await this.checkCommand('plink');

        if (usePlink) {
            // Use PuTTY's plink
            const cmd = [
                'plink',
                '-ssh',
                '-P', connection.port.toString(),
                '-l', connection.username,
                '-pw', password,
                connection.host
            ].join(' ');

            terminal.sendText(cmd, true);
        } else {
            // Fallback: copy password to clipboard and show instructions
            await vscode.env.clipboard.writeText(password);
            
            const cmd = this.buildSSHCommand(connection, '', undefined);
            terminal.sendText(cmd, true);
            
            vscode.window.showInformationMessage(
                `Password copied to clipboard. Please paste it when prompted.`,
                { modal: false }
            );
        }
    }

    /**
     * Connect with password on Unix-like systems
     */
    private async connectPasswordUnix(
        terminal: vscode.Terminal,
        connection: SSHConnection,
        password: string
    ): Promise<void> {
        // Check if sshpass is available
        const hasSshpass = await this.checkCommand('sshpass');

        if (hasSshpass) {
            const sshCmd = this.buildSSHCommand(connection, '', undefined);
            const cmd = `sshpass -p ${this.quotePassword(password)} ${sshCmd}`;
            terminal.sendText(cmd, true);
        } else {
            // Fallback: copy password to clipboard and show instructions
            await vscode.env.clipboard.writeText(password);
            
            const cmd = this.buildSSHCommand(connection, '', undefined);
            terminal.sendText(cmd, true);
            
            vscode.window.showInformationMessage(
                `sshpass not found. Password copied to clipboard. Please paste it when prompted.`,
                { modal: false }
            );
        }
    }

    /**
     * Check if a command is available
     */
    private async checkCommand(command: string): Promise<boolean> {
        try {
            const platform = os.platform();
            const checkCmd = platform === 'win32' ? 'where' : 'which';
            
            // Create a hidden terminal to check
            const terminal = vscode.window.createTerminal({
                name: 'Check Command',
                hideFromUser: true
            });

            return new Promise((resolve) => {
                const disposable = vscode.window.onDidCloseTerminal(t => {
                    if (t === terminal) {
                        disposable.dispose();
                        resolve(false);
                    }
                });

                terminal.sendText(`${checkCmd} ${command} && exit 0 || exit 1`, true);
                
                // Timeout after 2 seconds
                setTimeout(() => {
                    disposable.dispose();
                    terminal.dispose();
                    resolve(false);
                }, 2000);
            });
        } catch {
            return false;
        }
    }

    /**
     * Quote a path if it contains spaces
     */
    private quoteIfNeeded(path: string): string {
        if (path.includes(' ')) {
            return `"${path}"`;
        }
        return path;
    }

    /**
     * Quote password for shell command
     * Escape special characters
     */
    private quotePassword(password: string): string {
        // Escape single quotes and wrap in single quotes
        return `'${password.replace(/'/g, "'\\''")}'`;
    }

    /**
     * Test SSH connection without actually connecting
     */
    public async testConnection(connection: SSHConnection): Promise<{ success: boolean; message: string }> {
        try {
            // Build a test command that just checks connectivity
            const parts: string[] = ['ssh'];

            if (connection.port && connection.port !== 22) {
                parts.push('-p', connection.port.toString());
            }

            // Add connection timeout
            parts.push('-o', 'ConnectTimeout=5');
            parts.push('-o', 'BatchMode=yes');

            if (connection.authType === 'privateKey') {
                parts.push('-i', this.quoteIfNeeded(connection.credential));
            }

            parts.push(`${connection.username}@${connection.host}`);
            parts.push('exit');

            const testCmd = parts.join(' ');

            // Create a hidden terminal to test
            const terminal = vscode.window.createTerminal({
                name: 'SSH Test',
                hideFromUser: true
            });

            return new Promise((resolve) => {
                const disposable = vscode.window.onDidCloseTerminal(t => {
                    if (t === terminal) {
                        disposable.dispose();
                        resolve({
                            success: true,
                            message: 'Connection successful'
                        });
                    }
                });

                terminal.sendText(testCmd, true);

                // Timeout after 10 seconds
                setTimeout(() => {
                    disposable.dispose();
                    terminal.dispose();
                    resolve({
                        success: false,
                        message: 'Connection timeout'
                    });
                }, 10000);
            });
        } catch (error) {
            return {
                success: false,
                message: (error as Error).message
            };
        }
    }

    /**
     * Quick connect - show a quick pick to select and connect
     */
    public static async quickConnect(
        connections: SSHConnection[],
        launcher: SSHLauncher
    ): Promise<void> {
        const items = connections
            .filter(c => c.isActive)
            .map(conn => ({
                label: conn.name,
                description: `${conn.username}@${conn.host}:${conn.port}`,
                detail: conn.description,
                connection: conn
            }));

        if (items.length === 0) {
            vscode.window.showInformationMessage('No active SSH connections available');
            return;
        }

        const selected = await vscode.window.showQuickPick(items, {
            placeHolder: 'Select an SSH connection'
        });

        if (selected) {
            await launcher.connect(selected.connection);
        }
    }
}
