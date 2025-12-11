import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import { getPhaseDefinitions, generatePhaseFiles, getPhaseDescription, getPhaseComment } from '../services/phaseGenerator';
import { getOrgList, getOrgDetails } from '../services/orgService';
import { runSFDMU } from '../services/sfdmuRunner';
import { saveConfiguration, loadConfiguration, listConfigurations, deleteConfiguration, exportConfiguration, importConfiguration } from '../utils/fileUtils';
import { MigrationConfig, OrgInfo } from '../models/migrationConfig';

export class MigrationPanel {
    public static currentPanel: MigrationPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _workspaceFolder: vscode.WorkspaceFolder | undefined;

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._workspaceFolder = vscode.workspace.workspaceFolders?.[0];

        // Set the webview's initial html content
        this._update();

        // Listen for when the panel is disposed
        // This happens when the user closes the panel or when the panel is closed programmatically
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        // Handle messages from the webview
        this._panel.webview.onDidReceiveMessage(
            async (message: any) => {
                switch (message.command) {
                    case 'getPhaseDefinitions':
                        await this.handleGetPhaseDefinitions(message.includeProduct2);
                        return;
                    case 'getOrgList':
                        await this.handleGetOrgList();
                        return;
                    case 'getOrgDetails':
                        await this.handleGetOrgDetails(message.alias, message.type);
                        return;
                    case 'generateFiles':
                        await this.handleGenerateFiles(message.config, message.runAfter, message.simulation);
                        return;
                    case 'saveConfig':
                        await this.handleSaveConfig(message.config);
                        return;
                    case 'loadConfig':
                        await this.handleLoadConfig(message.name);
                        return;
                    case 'deleteConfig':
                        await this.handleDeleteConfig(message.name);
                        return;
                    case 'listConfigs':
                        await this.handleListConfigs();
                        return;
                    case 'checkPhaseFiles':
                        await this.handleCheckPhaseFiles(message.outputDir);
                        return;
                    case 'exportConfig':
                        await this.handleExportConfig(message.config);
                        return;
                    case 'importConfig':
                        await this.handleImportConfig(message.json);
                        return;
                    case 'runIndividualPhase':
                        await this.handleRunIndividualPhase(message.config, message.phaseNumber, message.simulation);
                        return;
                    case 'showError':
                        vscode.window.showErrorMessage(message.message);
                        return;
                    case 'showInfo':
                        vscode.window.showInformationMessage(message.message);
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    public static createOrShow(extensionUri: vscode.Uri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        // If we already have a panel, show it
        if (MigrationPanel.currentPanel) {
            MigrationPanel.currentPanel._panel.reveal(column);
            return;
        }

        // Otherwise, create a new panel
        const panel = vscode.window.createWebviewPanel(
            'sfdmuCpqMigration',
            'SFDMU CPQ Migration',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'ui')
                ],
                retainContextWhenHidden: true
            }
        );

        MigrationPanel.currentPanel = new MigrationPanel(panel, extensionUri);
    }

    public dispose() {
        MigrationPanel.currentPanel = undefined;

        // Clean up our resources
        this._panel.dispose();

        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }

    private _update() {
        const webview = this._panel.webview;
        this._panel.webview.html = this._getHtmlForWebview(webview);
    }

    private _getHtmlForWebview(webview: vscode.Webview): string {
        // Get paths to resources
        const scriptUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this._extensionUri, 'out', 'webview', 'ui', 'script.js')
        );
        const styleUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this._extensionUri, 'out', 'webview', 'ui', 'styles.css')
        );

        // Read the HTML file
        const htmlPath = path.join(
            this._extensionUri.fsPath,
            'out',
            'webview',
            'ui',
            'index.html'
        );

        let html = fsSync.readFileSync(htmlPath, 'utf8');

        // Replace resource paths with webview URIs
        html = html.replace(
            /<link rel="stylesheet" href="styles.css">/,
            `<link rel="stylesheet" href="${styleUri}">`
        );
        html = html.replace(
            /<script src="script.js"><\/script>/,
            `<script src="${scriptUri}"></script>`
        );

        return html;
    }

    private async handleGetPhaseDefinitions(includeProduct2: boolean) {
        try {
            const phases = getPhaseDefinitions(includeProduct2);
            this._panel.webview.postMessage({
                command: 'phaseDefinitions',
                phases: phases
            });
        } catch (error: any) {
            this.sendOutput(`Error getting phase definitions: ${error.message}`, 'error');
        }
    }

    private async handleGetOrgList() {
        try {
            const orgs = await getOrgList();
            this.sendOutput(`Found ${orgs.length} org(s)`, 'info');
            this._panel.webview.postMessage({
                command: 'orgList',
                orgs: orgs
            });
        } catch (error: any) {
            const errorMsg = `Error fetching org list: ${error.message}`;
            this.sendOutput(errorMsg, 'error');
            console.error('getOrgList error:', error);
            // Send empty list on error but still notify the UI
            this._panel.webview.postMessage({
                command: 'orgList',
                orgs: [],
                error: errorMsg
            });
        }
    }

    private async handleCheckPhaseFiles(outputDir: string) {
        try {
            if (!this._workspaceFolder) {
                this._panel.webview.postMessage({
                    command: 'phaseFilesStatus',
                    hasFiles: false
                });
                return;
            }

            const resolvedOutputDir = path.resolve(this._workspaceFolder.uri.fsPath, outputDir);
            let hasFiles = false;

            // Check if at least one Phase directory with export.json exists
            try {
                await fs.access(resolvedOutputDir);
                const entries = await fs.readdir(resolvedOutputDir);
                for (const entry of entries) {
                    if (entry.startsWith('Phase ')) {
                        const phaseDir = path.join(resolvedOutputDir, entry);
                        const exportJsonPath = path.join(phaseDir, 'export.json');
                        try {
                            await fs.access(exportJsonPath);
                            hasFiles = true;
                            break;
                        } catch {
                            // File doesn't exist, continue
                        }
                    }
                }
            } catch {
                // Directory doesn't exist
            }

            this._panel.webview.postMessage({
                command: 'phaseFilesStatus',
                hasFiles: hasFiles
            });
        } catch (error: any) {
            // If there's an error, assume no files exist
            this._panel.webview.postMessage({
                command: 'phaseFilesStatus',
                hasFiles: false
            });
        }
    }

    private async handleGetOrgDetails(alias: string, type: 'source' | 'target') {
        try {
            const org = await getOrgDetails(alias);
            this._panel.webview.postMessage({
                command: 'orgDetails',
                org: org,
                type: type
            });
        } catch (error: any) {
            this.sendOutput(`Error fetching org details: ${error.message}`, 'error');
        }
    }

    private async handleGenerateFiles(
        config: MigrationConfig,
        runAfter: boolean,
        simulation: boolean
    ) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }

            // Resolve output directory relative to workspace
            const outputDir = path.isAbsolute(config.outputDir)
                ? config.outputDir
                : path.join(this._workspaceFolder.uri.fsPath, config.outputDir);

            config.outputDir = outputDir;

            this.sendOutput('='.repeat(60), 'info');
            this.sendOutput('Generating phase files...', 'info');
            this.sendOutput(`Output directory: ${outputDir}`, 'info');
            this.sendOutput(`Selected phases: ${config.selectedPhases.sort((a, b) => a - b).join(', ')}`, 'info');
            this.sendOutput(`DML Operation: ${config.operation}`, 'info');
            if (config.modifiedSince) {
                this.sendOutput(`Modified since: ${config.modifiedSince}`, 'info');
            }
            this.sendOutput('='.repeat(60), 'info');

            // Generate phase files
            await generatePhaseFiles(config);

            this.sendOutput('', 'info'); // Empty line for spacing
            this.sendOutput(`✓ Phase files generated successfully in: ${outputDir}`, 'success');
            this.sendOutput('', 'info'); // Empty line for spacing

            this.sendOutput('', 'info'); // Empty line for spacing
            this.sendOutput('Phase files ready. Use the "Run Individual Phases" section below to execute migrations.', 'info');
            
            // Notify UI that files have been generated
            this._panel.webview.postMessage({
                command: 'phaseFilesStatus',
                hasFiles: true
            });
        } catch (error: any) {
            this.sendOutput('', 'error'); // Empty line for spacing
            this.sendOutput(`✗ Error generating files: ${error.message}`, 'error');
            if (error.stack) {
                this.sendOutput(error.stack, 'error');
            }
        }
    }

    private async runMigrations(config: MigrationConfig, simulation: boolean) {
        if (!this._workspaceFolder) {
            return;
        }

        const phases = getPhaseDefinitions(config.includeProduct2);
        const selectedPhases = phases.filter(p => config.selectedPhases.includes(p.phaseNumber));

        for (const phase of selectedPhases) {
            const phaseDir = path.join(config.outputDir, `Phase ${phase.phaseNumber}`);

            try {
                await fs.access(phaseDir);
            } catch {
                this.sendOutput(`Phase ${phase.phaseNumber} directory not found, skipping...`, 'error');
                continue;
            }

            this.sendOutput('', 'info'); // Empty line for spacing
            this.sendOutput(`Phase ${phase.phaseNumber}: ${phase.description}`, 'info');
            this.sendOutput('-'.repeat(60), 'info');

            try {
            const command = `sf sfdmu run --sourceusername "${config.sourceOrg.username}" --targetusername "${config.targetOrg.username}"${simulation ? ' --simulation' : ''}`;
            this.sendOutput(`Command: ${command}`, 'info');
            this.sendOutput(`Working directory: ${phaseDir}`, 'info');
            this.sendOutput('', 'info'); // Empty line before output

            // Stream output in real-time
            const result = await runSFDMU(
                phaseDir,
                config.sourceOrg.username,
                config.targetOrg.username,
                simulation,
                (data: string) => {
                    // Send output in real-time as it comes in
                    // Send ALL data immediately - don't filter or trim
                    // This ensures we see everything including progress indicators, partial lines, etc.
                    if (data && data.length > 0) {
                        // Determine line type for better formatting
                        if (data.includes('[ERROR]') || data.includes('ERROR:')) {
                            this.sendOutput(data, 'error');
                        } else if (data.includes('[SUCCESS]') || data.includes('SUCCESS:')) {
                            this.sendOutput(data, 'success');
                        } else if (data.includes('[INFO]') || data.includes('INFO:')) {
                            this.sendOutput(data, 'info');
                        } else {
                            // Send as-is to preserve formatting and progress indicators
                            // This includes partial lines, progress bars, carriage returns, etc.
                            this.sendOutput(data, 'info');
                        }
                    }
                }
            );

            // Also display the full output at the end (in case anything was missed)
            if (result.output) {
                const outputLines = result.output.split('\n');
                for (const line of outputLines) {
                    if (line.trim()) {
                        // Determine line type for better formatting
                        if (line.includes('[ERROR]') || line.includes('ERROR:')) {
                            this.sendOutput(line, 'error');
                        } else if (line.includes('[SUCCESS]') || line.includes('SUCCESS:')) {
                            this.sendOutput(line, 'success');
                        } else if (line.includes('[INFO]') || line.includes('INFO:')) {
                            this.sendOutput(line, 'info');
                        } else {
                            this.sendOutput(line, 'info');
                        }
                    }
                }
            }

                this.sendOutput('', 'info'); // Empty line after output
                this.sendOutput('-'.repeat(60), 'info');

                if (result.success) {
                    this.sendOutput(
                        `✓ Phase ${phase.phaseNumber} completed successfully${result.recordsProcessed ? ` (${result.recordsProcessed} records processed)` : ''}`,
                        'success'
                    );
                } else {
                    this.sendOutput(`✗ Phase ${phase.phaseNumber} failed`, 'error');
                    if (result.errors && result.errors.length > 0) {
                        this.sendOutput('Errors:', 'error');
                        result.errors.forEach(err => this.sendOutput(`  • ${err}`, 'error'));
                    }
                }
            } catch (error: any) {
                this.sendOutput('', 'error'); // Empty line
                this.sendOutput(`✗ Error running Phase ${phase.phaseNumber}: ${error.message}`, 'error');
                if (error.stack) {
                    this.sendOutput(error.stack, 'error');
                }
            }
        }

        this.sendOutput('', 'info'); // Empty line for spacing
        this.sendOutput('='.repeat(60), 'info');
        this.sendOutput(
            simulation 
                ? '✓ Simulation complete! Review the output above before running actual migration.' 
                : '✓ Migration complete!',
            simulation ? 'info' : 'success'
        );
        this.sendOutput('='.repeat(60), 'info');
    }

    private async handleSaveConfig(config: MigrationConfig) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }

            await saveConfiguration(config, this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configSaved',
                name: config.configName
            });
        } catch (error: any) {
            this.sendOutput(`Error saving configuration: ${error.message}`, 'error');
        }
    }

    private async handleLoadConfig(name: string) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }

            const config = await loadConfiguration(name, this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configLoaded',
                config: config,
                name: name
            });
        } catch (error: any) {
            this.sendOutput(`Error loading configuration: ${error.message}`, 'error');
        }
    }

    private async handleDeleteConfig(name: string) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }

            await deleteConfiguration(name, this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configDeleted',
                name: name
            });
        } catch (error: any) {
            this.sendOutput(`Error deleting configuration: ${error.message}`, 'error');
        }
    }

    private async handleListConfigs() {
        try {
            if (!this._workspaceFolder) {
                this._panel.webview.postMessage({
                    command: 'configList',
                    configs: []
                });
                return;
            }

            const configs = await listConfigurations(this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configList',
                configs: configs
            });
        } catch (error: any) {
            this.sendOutput(`Error listing configurations: ${error.message}`, 'error');
            this._panel.webview.postMessage({
                command: 'configList',
                configs: []
            });
        }
    }

    private async handleExportConfig(config: MigrationConfig) {
        try {
            const json = await exportConfiguration(config);
            this._panel.webview.postMessage({
                command: 'configExported',
                config: config
            });
        } catch (error: any) {
            this.sendOutput(`Error exporting configuration: ${error.message}`, 'error');
        }
    }

    private async handleImportConfig(json: string) {
        try {
            const config = await importConfiguration(json);
            this._panel.webview.postMessage({
                command: 'configImported',
                config: config
            });
        } catch (error: any) {
            this.sendOutput(`Error importing configuration: ${error.message}`, 'error');
        }
    }

    private async handleRunIndividualPhase(
        config: MigrationConfig,
        phaseNumber: number,
        simulation: boolean
    ) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }

            // Resolve output directory relative to workspace
            const outputDir = path.isAbsolute(config.outputDir)
                ? config.outputDir
                : path.join(this._workspaceFolder.uri.fsPath, config.outputDir);

            // Construct absolute path to phase directory
            const phaseDir = path.resolve(path.join(outputDir, `Phase ${phaseNumber}`));

            // Check if phase directory exists
            try {
                await fs.access(phaseDir);
            } catch {
                this.sendOutput(`Phase ${phaseNumber} directory not found: ${phaseDir}`, 'error');
                this.sendOutput(`Please generate phase files first using the "Generate Files" button.`, 'error');
                return;
            }
            
            // Check if export.json exists
            const exportJsonPath = path.join(phaseDir, 'export.json');
            try {
                await fs.access(exportJsonPath);
            } catch {
                this.sendOutput(`Phase ${phaseNumber} export.json not found at: ${exportJsonPath}`, 'error');
                this.sendOutput(`Please generate phase files first using the "Generate Files" button.`, 'error');
                return;
            }

            // Get phase definition
            const phases = getPhaseDefinitions(config.includeProduct2);
            const phase = phases.find(p => p.phaseNumber === phaseNumber);

            if (!phase) {
                this.sendOutput(`Error: Phase ${phaseNumber} not found`, 'error');
                return;
            }

            this.sendOutput('', 'info'); // Empty line for spacing
            this.sendOutput('='.repeat(60), 'info');
            this.sendOutput(`Running Phase ${phaseNumber}${simulation ? ' (SIMULATION MODE)' : ''}`, 'info');
            this.sendOutput(`Phase: ${phase.description}`, 'info');
            this.sendOutput('-'.repeat(60), 'info');

            const command = `sf sfdmu run --sourceusername "${config.sourceOrg.username}" --targetusername "${config.targetOrg.username}"${simulation ? ' --simulation' : ''}`;
            this.sendOutput(`Command: ${command}`, 'info');
            this.sendOutput(`Working directory: ${phaseDir}`, 'info');
            this.sendOutput(`Export.json location: ${exportJsonPath}`, 'info');
            this.sendOutput('', 'info'); // Empty line before output
            this.sendOutput('Opening terminal for interactive execution...', 'info');
            this.sendOutput('You can respond to prompts (y/n) directly in the terminal.', 'info');
            this.sendOutput('', 'info'); // Empty line before output

            // Use VSCode Terminal API for interactive execution
            await this.runSFDMUInTerminal(
                phaseDir,
                config.sourceOrg.username,
                config.targetOrg.username,
                simulation,
                phaseNumber
            );
        } catch (error: any) {
            this.sendOutput('', 'error'); // Empty line
            this.sendOutput(`✗ Error running Phase ${phaseNumber}: ${error.message}`, 'error');
            if (error.stack) {
                this.sendOutput(error.stack, 'error');
            }
        }
    }

    private async runSFDMUInTerminal(
        phaseDir: string,
        sourceUsername: string,
        targetUsername: string,
        simulation: boolean,
        phaseNumber: number
    ): Promise<void> {
        // Create a terminal for interactive execution
        const terminal = vscode.window.createTerminal({
            name: `SFDMU Phase ${phaseNumber}${simulation ? ' (Simulation)' : ''}`,
            cwd: phaseDir
        });

        // Build the command
        let command = `sf sfdmu run --sourceusername "${sourceUsername}" --targetusername "${targetUsername}"`;
        if (simulation) {
            command += ' --simulation';
        }

        // Show the terminal
        terminal.show(true);

        // Send the command to the terminal
        terminal.sendText(command);

        // Show a message to the user
        vscode.window.showInformationMessage(
            `Phase ${phaseNumber} command sent to terminal. You can interact with prompts (y/n) directly in the terminal.`,
            'OK'
        );
    }

    private sendOutput(text: string, type: 'info' | 'success' | 'error' = 'info') {
        // Use VSCode notifications instead of webview output panel
        const trimmedText = text.trim();
        if (!trimmedText) {
            return; // Skip empty messages
        }
        
        // Show notifications for important messages
        if (type === 'error') {
            vscode.window.showErrorMessage(trimmedText);
        } else if (type === 'success') {
            vscode.window.showInformationMessage(trimmedText);
        } else {
            // For info messages, only show important ones (not every line)
            // Show notifications for key events like completion, errors, etc.
            if (trimmedText.includes('✓') || trimmedText.includes('✗') || 
                trimmedText.includes('Error:') || trimmedText.includes('successfully') ||
                trimmedText.includes('Opening terminal')) {
                vscode.window.showInformationMessage(trimmedText);
            }
        }
    }
}

