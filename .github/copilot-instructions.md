# VSCode Terminal Environment Variables Extension

## Project Overview
A VSCode extension that provides a sidebar panel to manage terminal environment variables with CRUD operations.

## Features
- Sidebar tree view to display environment variable configurations
- Add new configurations with custom environment variables
- Apply configurations to the active terminal with one click
- Edit existing configurations
- Delete configurations
- Expandable tree view to inspect all variables in each configuration

## How It Works
1. Click the Terminal Env Vars icon in the activity bar
2. Add configurations by clicking the + button
3. Enter environment variables in format: KEY1=value1,KEY2=value2
4. Click the play button on any configuration to apply to active terminal
5. Environment variables are set using platform-specific commands (PowerShell on Windows, export on Linux/macOS)

## UI Design
- **Sidebar**: List view with apply and delete buttons
- **Editor Tab**: Opens when adding or editing configurations with a visual form interface
- **Operations**: 
  - Add/Edit: Opens in editor tab with Webview form
  - Apply: Directly applies to active terminal
  - Delete: Removes from sidebar

## Key Features (v0.0.1)
1. **Simplified Sidebar**: Only shows config name and description (no expanded variables)
2. **Double-Click to Edit**: Double-clicking a config opens it in editor tab
3. **Dual-Tab Editor**: 
   - Custom Tab: Edit your environment variables
   - Global Tab: Read-only view of system env vars, double-click to copy to custom
4. **Multi-Language**: Auto-switches between Chinese and English based on VSCode language

## Development Status
✅ All tasks completed
✅ Extension ready for testing

## Testing
Press F5 to launch the extension development host and test the sidebar functionality.
