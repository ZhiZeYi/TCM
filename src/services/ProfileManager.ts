/**
 * ProfileManager - Manage both global and workspace-level profiles
 * 
 * Features:
 * - Global profiles: stored in extension global storage
 * - Workspace profiles: stored in .vscode/tcm.json
 * - Profile inheritance: workspace profiles can extend global ones
 * - .env file import support
 */

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { TerminalProfile, EnvVarItem, VarType, EnvVarMode } from '../models/Profile';
import { TemplateService } from './TemplateService';

export interface ProfileStorage {
    profiles: TerminalProfile[];
    version: string;
}

export class ProfileManager {
    private globalProfiles: Map<string, TerminalProfile> = new Map();
    private workspaceProfiles: Map<string, TerminalProfile> = new Map();
    private templateService: TemplateService | null = null;

    constructor(
        private globalStoragePath: string,
        private workspaceFolders: readonly vscode.WorkspaceFolder[]
    ) {
        this.loadGlobalProfiles();
        this.loadWorkspaceProfiles();
    }

    /**
     * Set template service instance
     */
    public setTemplateService(service: TemplateService): void {
        this.templateService = service;
    }

    /**
     * Load global profiles from extension storage
     */
    private loadGlobalProfiles(): void {
        const globalFile = path.join(this.globalStoragePath, 'profiles.json');
        if (fs.existsSync(globalFile)) {
            try {
                const content = fs.readFileSync(globalFile, 'utf-8');
                const storage: ProfileStorage = JSON.parse(content);
                storage.profiles.forEach(profile => {
                    this.globalProfiles.set(profile.id, profile);
                });
            } catch (error) {
                console.error('Failed to load global profiles:', error);
            }
        }
    }

    /**
     * Load workspace profiles from .vscode/tcm.json
     */
    private loadWorkspaceProfiles(): void {
        for (const folder of this.workspaceFolders) {
            const wsFile = path.join(folder.uri.fsPath, '.vscode', 'tcm.json');
            if (fs.existsSync(wsFile)) {
                try {
                    const content = fs.readFileSync(wsFile, 'utf-8');
                    const storage: ProfileStorage = JSON.parse(content);
                    storage.profiles.forEach(profile => {
                        this.workspaceProfiles.set(profile.id, profile);
                    });
                } catch (error) {
                    console.error('Failed to load workspace profiles:', error);
                }
            }
        }
    }

    /**
     * Save global profiles
     */
    private saveGlobalProfiles(): void {
        const globalFile = path.join(this.globalStoragePath, 'profiles.json');
        const storage: ProfileStorage = {
            version: '1.0.0',
            profiles: Array.from(this.globalProfiles.values())
        };
        fs.writeFileSync(globalFile, JSON.stringify(storage, null, 2));
    }

    /**
     * Save workspace profiles
     */
    private saveWorkspaceProfiles(): void {
        if (this.workspaceFolders.length === 0) {
            return;
        }
        const folder = this.workspaceFolders[0]; // Use first workspace folder
        const vscodeDir = path.join(folder.uri.fsPath, '.vscode');
        if (!fs.existsSync(vscodeDir)) {
            fs.mkdirSync(vscodeDir, { recursive: true });
        }
        const wsFile = path.join(vscodeDir, 'tcm.json');
        const storage: ProfileStorage = {
            version: '1.0.0',
            profiles: Array.from(this.workspaceProfiles.values())
        };
        fs.writeFileSync(wsFile, JSON.stringify(storage, null, 2));
    }

    /**
     * Get all profiles (global + workspace)
     */
    public getAllProfiles(): TerminalProfile[] {
        return [
            ...Array.from(this.globalProfiles.values()),
            ...Array.from(this.workspaceProfiles.values())
        ];
    }

    /**
     * Get profile by ID (searches both global and workspace)
     */
    public getProfile(id: string): TerminalProfile | undefined {
        return this.workspaceProfiles.get(id) || this.globalProfiles.get(id);
    }

    /**
     * Create a new profile
     * @param isWorkspace - whether to save as workspace profile
     * @param options - additional options like inherits, group, icon, color, autoRun
     */
    public createProfile(
        name: string,
        description: string,
        variables: EnvVarItem[],
        isWorkspace: boolean = false,
        options?: string | {
            inherits?: string;
            group?: string;
            icon?: string;
            color?: string;
            autoRun?: TerminalProfile['autoRun'];
        }
    ): TerminalProfile {
        // Support both string (for backward compat) and object options
        const opts = typeof options === 'string'
            ? { inherits: options }
            : (options || {});

        const profile: TerminalProfile = {
            id: this.generateId(),
            name,
            description,
            scope: isWorkspace ? 'workspace' : 'global',
            variables,
            timestamp: Date.now(),
            inherits: opts.inherits,
            group: opts.group,
            icon: opts.icon,
            color: opts.color,
            autoRun: opts.autoRun
        };

        if (isWorkspace) {
            this.workspaceProfiles.set(profile.id, profile);
            this.saveWorkspaceProfiles();
        } else {
            this.globalProfiles.set(profile.id, profile);
            this.saveGlobalProfiles();
        }

        return profile;
    }

    /**
     * Update an existing profile
     */
    public updateProfile(
        id: string,
        updates: Partial<TerminalProfile>
    ): boolean {
        const isWorkspace = this.workspaceProfiles.has(id);
        const isGlobal = this.globalProfiles.has(id);

        if (!isWorkspace && !isGlobal) {
            return false;
        }

        const existing = this.getProfile(id)!;
        const updated: TerminalProfile = {
            ...existing,
            ...updates,
            id, // Preserve ID
            timestamp: Date.now()
        };

        if (isWorkspace) {
            this.workspaceProfiles.set(id, updated);
            this.saveWorkspaceProfiles();
        } else {
            this.globalProfiles.set(id, updated);
            this.saveGlobalProfiles();
        }

        return true;
    }

    /**
     * Delete a profile
     */
    public deleteProfile(id: string): boolean {
        if (this.workspaceProfiles.has(id)) {
            this.workspaceProfiles.delete(id);
            this.saveWorkspaceProfiles();
            return true;
        }
        if (this.globalProfiles.has(id)) {
            this.globalProfiles.delete(id);
            this.saveGlobalProfiles();
            return true;
        }
        return false;
    }

    /**
     * Resolve profile with inheritance
     * If profile extends another, merge variables
     */
    public resolveProfile(id: string): TerminalProfile | undefined {
        const profile = this.getProfile(id);
        if (!profile) {
            return undefined;
        }

        if (!profile.inherits) {
            return profile;
        }

        const parent = this.getProfile(profile.inherits);
        if (!parent) {
            console.warn(`Parent profile not found: ${profile.inherits}`);
            return profile;
        }

        // Merge variables: child overrides parent
        const parentVars = new Map(parent.variables.map(v => [v.key, v]));
        profile.variables.forEach(v => {
            parentVars.set(v.key, v);
        });

        return {
            ...profile,
            variables: Array.from(parentVars.values())
        };
    }

    /**
     * Import from .env file
     */
    public async importFromEnvFile(filePath: string, profileName: string, isWorkspace: boolean): Promise<TerminalProfile> {
        const content = fs.readFileSync(filePath, 'utf-8');
        const variables: EnvVarItem[] = [];

        // Parse .env format (KEY=value, one per line)
        const lines = content.split('\n');
        for (const line of lines) {
            const trimmed = line.trim();
            // Skip empty lines and comments
            if (!trimmed || trimmed.startsWith('#')) {
                continue;
            }

            const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
            if (match) {
                const [, key, value] = match;
                // Remove quotes if present
                const cleanValue = value.replace(/^["']|["']$/g, '');
                variables.push({
                    key,
                    value: cleanValue,
                    type: 'literal' as VarType,
                    mode: 'override',  // 导入的环境变量默认使用覆盖模式
                    isActive: true
                });
            }
        }

        return this.createProfile(
            profileName,
            `Imported from ${path.basename(filePath)}`,
            variables,
            isWorkspace
        );
    }

    /**
     * Create profile from template
     */
    public async createFromTemplate(templateName: string, isWorkspace: boolean): Promise<TerminalProfile> {
        const templates = await this.getTemplates();
        const template = templates.find(t => t.name === templateName);

        if (!template) {
            throw new Error(`Template not found: ${templateName}`);
        }

        return this.createProfile(
            template.name,
            template.description || '',
            template.variables,
            isWorkspace
        );
    }

    /**
     * Get templates from TemplateService or fallback to builtin
     */
    public async getTemplates(): Promise<TerminalProfile[]> {
        if (this.templateService) {
            return this.templateService.getTemplates();
        }
        return this.getBuiltinTemplates();
    }

    /**
     * Get builtin templates (fallback)
     */
    private getBuiltinTemplates(): TerminalProfile[] {
        return [
            {
                id: 'template-git',
                name: 'Git Development',
                description: 'Common Git configuration',
                scope: 'global',
                variables: [
                    { key: 'GIT_AUTHOR_NAME', type: 'literal', value: '', isActive: true },
                    { key: 'GIT_AUTHOR_EMAIL', type: 'literal', value: '', isActive: true },
                    { key: 'GIT_COMMITTER_NAME', type: 'literal', value: '', isActive: true },
                    { key: 'GIT_COMMITTER_EMAIL', type: 'literal', value: '', isActive: true },
                    { key: 'GIT_EDITOR', type: 'literal', value: 'code --wait', isActive: true }
                ],
                timestamp: Date.now()
            },
            {
                id: 'template-ai',
                name: 'AI Development',
                description: 'API keys for AI services',
                scope: 'global',
                variables: [
                    { key: 'OPENAI_API_KEY', type: 'secretRef', value: '', isActive: true },
                    { key: 'ANTHROPIC_API_KEY', type: 'secretRef', value: '', isActive: true },
                    { key: 'GEMINI_API_KEY', type: 'secretRef', value: '', isActive: true }
                ],
                timestamp: Date.now()
            },
            {
                id: 'template-devops',
                name: 'DevOps',
                description: 'CI/CD and cloud credentials',
                scope: 'global',
                variables: [
                    { key: 'AWS_ACCESS_KEY_ID', type: 'secretRef', value: '', isActive: true },
                    { key: 'AWS_SECRET_ACCESS_KEY', type: 'secretRef', value: '', isActive: true },
                    { key: 'AWS_DEFAULT_REGION', type: 'literal', value: 'us-east-1', isActive: true },
                    { key: 'DOCKER_USERNAME', type: 'literal', value: '', isActive: true },
                    { key: 'DOCKER_PASSWORD', type: 'secretRef', value: '', isActive: true }
                ],
                timestamp: Date.now()
            },
            {
                id: 'template-node',
                name: 'Node.js Development',
                description: 'Node package management',
                scope: 'global',
                variables: [
                    { key: 'NPM_TOKEN', type: 'secretRef', value: '', isActive: true },
                    { key: 'NODE_ENV', type: 'literal', value: 'development', isActive: true },
                    { key: 'NODE_OPTIONS', type: 'literal', value: '--max-old-space-size=4096', isActive: true }
                ],
                timestamp: Date.now()
            }
        ];
    }

    /**
     * Refresh templates from remote
     */
    public async refreshTemplates(): Promise<TerminalProfile[]> {
        if (this.templateService) {
            return this.templateService.refreshTemplates();
        }
        return this.getBuiltinTemplates();
    }

    private generateId(): string {
        return `profile_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    }

    /**
     * Export profile to JSON file
     * @param id Profile ID
     * @param filePath Destination file path
     */
    public async exportToJson(id: string, filePath: string): Promise<void> {
        const profile = this.resolveProfile(id);
        if (!profile) {
            throw new Error(`Profile not found: ${id}`);
        }

        const exportData = {
            version: '1.0.0',
            exportedAt: new Date().toISOString(),
            profile: {
                name: profile.name,
                description: profile.description,
                group: profile.group,
                icon: profile.icon,
                color: profile.color,
                autoRun: profile.autoRun,
                variables: profile.variables.map(v => ({
                    key: v.key,
                    value: v.type === 'secretRef' ? '' : v.value, // Don't export secret values
                    type: v.type,
                    mode: v.mode,
                    description: v.description,
                    isActive: v.isActive
                }))
            }
        };

        fs.writeFileSync(filePath, JSON.stringify(exportData, null, 2), 'utf-8');
    }

    /**
     * Export profile to .env file format
     * @param id Profile ID
     * @param filePath Destination file path
     * @param includeComments Whether to include comments
     */
    public async exportToEnvFile(id: string, filePath: string, includeComments: boolean = true): Promise<void> {
        const profile = this.resolveProfile(id);
        if (!profile) {
            throw new Error(`Profile not found: ${id}`);
        }

        const lines: string[] = [];

        if (includeComments) {
            lines.push(`# ${profile.name}`);
            if (profile.description) {
                lines.push(`# ${profile.description}`);
            }
            lines.push(`# Exported at: ${new Date().toISOString()}`);
            lines.push('');
        }

        for (const v of profile.variables) {
            if (!v.isActive) {
                if (includeComments) {
                    lines.push(`# (disabled) ${v.key}=`);
                }
                continue;
            }

            if (v.type === 'secretRef') {
                if (includeComments) {
                    lines.push(`# Secret reference - please fill in the value manually`);
                }
                lines.push(`${v.key}=`);
            } else {
                // Escape special characters for .env format
                let value = v.value || '';
                if (value.includes(' ') || value.includes('"') || value.includes("'")) {
                    value = `"${value.replace(/"/g, '\\"')}"`;
                }
                lines.push(`${v.key}=${value}`);
            }
        }

        fs.writeFileSync(filePath, lines.join('\n'), 'utf-8');
    }

    /**
     * Import profile from JSON file
     * @param filePath Source file path
     * @param isWorkspace Whether to save as workspace profile
     */
    public async importFromJson(filePath: string, isWorkspace: boolean): Promise<TerminalProfile> {
        const content = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(content);

        if (!data.profile || !data.profile.name) {
            throw new Error('Invalid profile JSON format');
        }

        const variables: EnvVarItem[] = (data.profile.variables || []).map((v: Partial<EnvVarItem>) => ({
            key: v.key || '',
            value: v.value || '',
            type: (v.type as VarType) || 'literal',
            mode: v.mode || 'override',
            description: v.description,
            isActive: v.isActive !== false
        }));

        return this.createProfile(
            data.profile.name,
            data.profile.description || '',
            variables,
            isWorkspace,
            {
                group: data.profile.group,
                icon: data.profile.icon,
                color: data.profile.color,
                autoRun: data.profile.autoRun
            }
        );
    }
}
