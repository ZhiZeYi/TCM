/**
 * SSHManager - 管理SSH连接配置
 * 
 * 功能：
 * - 全局SSH连接：存储在扩展全局存储中
 * - 工作区SSH连接：存储在 .vscode/ssh-connections.json
 * - SSH分组管理
 * - 连接历史和统计
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { SSHConnection, SSHScope, SSHGroup } from '../models/SSHConnection';
import { randomUUID } from 'crypto';

export interface SSHStorage {
    connections: SSHConnection[];
    groups?: SSHGroup[];
    version: string;
}

export class SSHManager {
    private globalConnections: Map<string, SSHConnection> = new Map();
    private workspaceConnections: Map<string, SSHConnection> = new Map();
    private groups: Map<string, SSHGroup> = new Map();
    
    constructor(
        private globalStoragePath: string,
        private workspaceFolders: readonly vscode.WorkspaceFolder[]
    ) {
        this.loadGlobalConnections();
        this.loadWorkspaceConnections();
    }

    /**
     * 从扩展全局存储加载SSH连接
     */
    private loadGlobalConnections(): void {
        const globalFile = path.join(this.globalStoragePath, 'ssh-connections.json');
        if (fs.existsSync(globalFile)) {
            try {
                const content = fs.readFileSync(globalFile, 'utf-8');
                const storage: SSHStorage = JSON.parse(content);
                storage.connections.forEach(conn => {
                    this.globalConnections.set(conn.id, conn);
                });
                if (storage.groups) {
                    storage.groups.forEach(group => {
                        this.groups.set(group.id, group);
                    });
                }
            } catch (error) {
                console.error('Failed to load global SSH connections:', error);
            }
        }
    }

    /**
     * 从工作区加载SSH连接
     */
    private loadWorkspaceConnections(): void {
        if (this.workspaceFolders.length === 0) {
            return;
        }

        this.workspaceFolders.forEach(folder => {
            const wsFile = path.join(folder.uri.fsPath, '.vscode', 'ssh-connections.json');
            if (fs.existsSync(wsFile)) {
                try {
                    const content = fs.readFileSync(wsFile, 'utf-8');
                    const storage: SSHStorage = JSON.parse(content);
                    storage.connections.forEach(conn => {
                        this.workspaceConnections.set(conn.id, conn);
                    });
                } catch (error) {
                    console.error(`Failed to load workspace SSH connections from ${folder.name}:`, error);
                }
            }
        });
    }

    /**
     * 保存全局SSH连接
     */
    private saveGlobalConnections(): void {
        const storage: SSHStorage = {
            connections: Array.from(this.globalConnections.values()),
            groups: Array.from(this.groups.values()),
            version: '1.0.0'
        };

        const globalFile = path.join(this.globalStoragePath, 'ssh-connections.json');
        fs.writeFileSync(globalFile, JSON.stringify(storage, null, 2));
    }

    /**
     * 保存工作区SSH连接
     */
    private saveWorkspaceConnections(): void {
        if (this.workspaceFolders.length === 0) {
            return;
        }

        const folder = this.workspaceFolders[0];
        const vscodePath = path.join(folder.uri.fsPath, '.vscode');
        if (!fs.existsSync(vscodePath)) {
            fs.mkdirSync(vscodePath, { recursive: true });
        }

        const storage: SSHStorage = {
            connections: Array.from(this.workspaceConnections.values()),
            version: '1.0.0'
        };

        const wsFile = path.join(vscodePath, 'ssh-connections.json');
        fs.writeFileSync(wsFile, JSON.stringify(storage, null, 2));
    }

    /**
     * 获取所有SSH连接
     */
    public getAllConnections(): SSHConnection[] {
        return [
            ...Array.from(this.globalConnections.values()),
            ...Array.from(this.workspaceConnections.values())
        ];
    }

    /**
     * 根据作用域获取SSH连接
     */
    public getConnectionsByScope(scope: SSHScope): SSHConnection[] {
        if (scope === 'global') {
            return Array.from(this.globalConnections.values());
        } else {
            return Array.from(this.workspaceConnections.values());
        }
    }

    /**
     * 根据ID获取SSH连接
     */
    public getConnection(id: string): SSHConnection | undefined {
        return this.globalConnections.get(id) || this.workspaceConnections.get(id);
    }

    /**
     * 创建新的SSH连接
     */
    public createConnection(
        name: string,
        host: string,
        port: number,
        username: string,
        authType: 'password' | 'privateKey',
        credential: string,
        scope: SSHScope,
        options?: {
            description?: string;
            passphrase?: string;
            remoteWorkDir?: string;
            autoCommands?: string[];
            sshOptions?: Record<string, string>;
            tags?: string[];
        }
    ): SSHConnection {
        const connection: SSHConnection = {
            id: randomUUID(),
            name,
            host,
            port,
            username,
            authType,
            credential,
            scope,
            isActive: true,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            description: options?.description,
            passphrase: options?.passphrase,
            remoteWorkDir: options?.remoteWorkDir,
            autoCommands: options?.autoCommands,
            sshOptions: options?.sshOptions,
            tags: options?.tags
        };

        if (scope === 'global') {
            this.globalConnections.set(connection.id, connection);
            this.saveGlobalConnections();
        } else {
            this.workspaceConnections.set(connection.id, connection);
            this.saveWorkspaceConnections();
        }

        return connection;
    }

    /**
     * 更新SSH连接
     */
    public updateConnection(id: string, updates: Partial<SSHConnection>): void {
        const connection = this.getConnection(id);
        if (!connection) {
            throw new Error(`Connection ${id} not found`);
        }

        const updated = {
            ...connection,
            ...updates,
            id: connection.id, // ID不可更改
            scope: connection.scope, // 作用域不可更改
            createdAt: connection.createdAt, // 创建时间不可更改
            updatedAt: Date.now()
        };

        if (connection.scope === 'global') {
            this.globalConnections.set(id, updated);
            this.saveGlobalConnections();
        } else {
            this.workspaceConnections.set(id, updated);
            this.saveWorkspaceConnections();
        }
    }

    /**
     * 删除SSH连接
     */
    public deleteConnection(id: string): void {
        const connection = this.getConnection(id);
        if (!connection) {
            throw new Error(`Connection ${id} not found`);
        }

        if (connection.scope === 'global') {
            this.globalConnections.delete(id);
            this.saveGlobalConnections();
        } else {
            this.workspaceConnections.delete(id);
            this.saveWorkspaceConnections();
        }
    }

    /**
     * 切换SSH连接的启用状态
     */
    public toggleConnection(id: string): void {
        const connection = this.getConnection(id);
        if (!connection) {
            throw new Error(`Connection ${id} not found`);
        }

        this.updateConnection(id, { isActive: !connection.isActive });
    }

    /**
     * 更新连接的最后使用时间
     */
    public updateLastUsed(id: string): void {
        this.updateConnection(id, { lastUsedAt: Date.now() });
    }

    /**
     * 复制SSH连接
     */
    public duplicateConnection(id: string, newScope?: SSHScope): SSHConnection {
        const original = this.getConnection(id);
        if (!original) {
            throw new Error(`Connection ${id} not found`);
        }

        const duplicated: SSHConnection = {
            ...original,
            id: randomUUID(),
            name: `${original.name} (Copy)`,
            scope: newScope || original.scope,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            lastUsedAt: undefined
        };

        if (duplicated.scope === 'global') {
            this.globalConnections.set(duplicated.id, duplicated);
            this.saveGlobalConnections();
        } else {
            this.workspaceConnections.set(duplicated.id, duplicated);
            this.saveWorkspaceConnections();
        }

        return duplicated;
    }

    /**
     * 创建连接组
     */
    public createGroup(name: string, description?: string): SSHGroup {
        const group: SSHGroup = {
            id: randomUUID(),
            name,
            description,
            connectionIds: [],
            order: this.groups.size
        };

        this.groups.set(group.id, group);
        this.saveGlobalConnections();

        return group;
    }

    /**
     * 添加连接到组
     */
    public addConnectionToGroup(connectionId: string, groupId: string): void {
        const group = this.groups.get(groupId);
        if (!group) {
            throw new Error(`Group ${groupId} not found`);
        }

        if (!group.connectionIds.includes(connectionId)) {
            group.connectionIds.push(connectionId);
            this.saveGlobalConnections();
        }
    }

    /**
     * 从组中移除连接
     */
    public removeConnectionFromGroup(connectionId: string, groupId: string): void {
        const group = this.groups.get(groupId);
        if (!group) {
            throw new Error(`Group ${groupId} not found`);
        }

        const index = group.connectionIds.indexOf(connectionId);
        if (index > -1) {
            group.connectionIds.splice(index, 1);
            this.saveGlobalConnections();
        }
    }

    /**
     * 获取所有分组
     */
    public getAllGroups(): SSHGroup[] {
        return Array.from(this.groups.values()).sort((a, b) => a.order - b.order);
    }

    /**
     * 搜索SSH连接
     */
    public searchConnections(keyword: string): SSHConnection[] {
        const lowerKeyword = keyword.toLowerCase();
        return this.getAllConnections().filter(conn => 
            conn.name.toLowerCase().includes(lowerKeyword) ||
            conn.host.toLowerCase().includes(lowerKeyword) ||
            conn.username.toLowerCase().includes(lowerKeyword) ||
            conn.description?.toLowerCase().includes(lowerKeyword) ||
            conn.tags?.some(tag => tag.toLowerCase().includes(lowerKeyword))
        );
    }

    /**
     * 按标签过滤连接
     */
    public filterByTag(tag: string): SSHConnection[] {
        return this.getAllConnections().filter(conn => 
            conn.tags?.includes(tag)
        );
    }

    /**
     * 获取最近使用的连接
     */
    public getRecentConnections(limit: number = 5): SSHConnection[] {
        return this.getAllConnections()
            .filter(conn => conn.lastUsedAt)
            .sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0))
            .slice(0, limit);
    }

    /**
     * 导出连接配置（不包含敏感信息）
     */
    public exportConnections(ids?: string[]): Partial<SSHConnection>[] {
        const connections = ids 
            ? ids.map(id => this.getConnection(id)).filter(c => c !== undefined) as SSHConnection[]
            : this.getAllConnections();

        return connections.map(conn => ({
            name: conn.name,
            description: conn.description,
            host: conn.host,
            port: conn.port,
            username: conn.username,
            authType: conn.authType,
            remoteWorkDir: conn.remoteWorkDir,
            autoCommands: conn.autoCommands,
            sshOptions: conn.sshOptions,
            tags: conn.tags
        }));
    }
}
