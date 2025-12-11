"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.MigrationPanel = void 0;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const fs = __importStar(require("fs-extra"));
const phaseGenerator_1 = require("../services/phaseGenerator");
const orgService_1 = require("../services/orgService");
const sfdmuRunner_1 = require("../services/sfdmuRunner");
const fileUtils_1 = require("../utils/fileUtils");
class MigrationPanel {
    constructor(panel, extensionUri) {
        this._disposables = [];
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        // Set the webview's initial html content
        this._update();
        // Listen for when the panel is disposed
        // This happens when the user closes the panel or when the panel is closed programmatically
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
        // Handle messages from the webview
        this._panel.webview.onDidReceiveMessage(async (message) => {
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
        }, null, this._disposables);
    }
    static createOrShow(extensionUri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;
        // If we already have a panel, show it
        if (MigrationPanel.currentPanel) {
            MigrationPanel.currentPanel._panel.reveal(column);
            return;
        }
        // Otherwise, create a new panel
        const panel = vscode.window.createWebviewPanel('sfdmuCpqMigration', 'SFDMU CPQ Migration', column || vscode.ViewColumn.One, {
            enableScripts: true,
            localResourceRoots: [
                vscode.Uri.joinPath(extensionUri, 'src', 'webview', 'ui')
            ],
            retainContextWhenHidden: true
        });
        MigrationPanel.currentPanel = new MigrationPanel(panel, extensionUri);
    }
    dispose() {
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
    _update() {
        const webview = this._panel.webview;
        this._panel.webview.html = this._getHtmlForWebview(webview);
    }
    _getHtmlForWebview(webview) {
        // Get paths to resources
        const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'src', 'webview', 'ui', 'script.js'));
        const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'src', 'webview', 'ui', 'styles.css'));
        // Read the HTML file
        const htmlPath = path.join(this._extensionUri.fsPath, 'src', 'webview', 'ui', 'index.html');
        let html = fs.readFileSync(htmlPath, 'utf8');
        // Replace resource paths with webview URIs
        html = html.replace(/<link rel="stylesheet" href="styles.css">/, `<link rel="stylesheet" href="${styleUri}">`);
        html = html.replace(/<script src="script.js"><\/script>/, `<script src="${scriptUri}"></script>`);
        return html;
    }
    async handleGetPhaseDefinitions(includeProduct2) {
        try {
            const phases = (0, phaseGenerator_1.getPhaseDefinitions)(includeProduct2);
            this._panel.webview.postMessage({
                command: 'phaseDefinitions',
                phases: phases
            });
        }
        catch (error) {
            this.sendOutput(`Error getting phase definitions: ${error.message}`, 'error');
        }
    }
    async handleGetOrgList() {
        try {
            const orgs = await (0, orgService_1.getOrgList)();
            this.sendOutput(`Found ${orgs.length} org(s)`, 'info');
            this._panel.webview.postMessage({
                command: 'orgList',
                orgs: orgs
            });
        }
        catch (error) {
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
    async handleGetOrgDetails(alias, type) {
        try {
            const org = await (0, orgService_1.getOrgDetails)(alias);
            this._panel.webview.postMessage({
                command: 'orgDetails',
                org: org,
                type: type
            });
        }
        catch (error) {
            this.sendOutput(`Error fetching org details: ${error.message}`, 'error');
        }
    }
    async handleGenerateFiles(config, runAfter, simulation) {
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
            await (0, phaseGenerator_1.generatePhaseFiles)(config);
            this.sendOutput('', 'info'); // Empty line for spacing
            this.sendOutput(`✓ Phase files generated successfully in: ${outputDir}`, 'success');
            this.sendOutput('', 'info'); // Empty line for spacing
            this.sendOutput('', 'info'); // Empty line for spacing
            this.sendOutput('Phase files ready. Use the "Run Individual Phases" section below to execute migrations.', 'info');
        }
        catch (error) {
            this.sendOutput('', 'error'); // Empty line for spacing
            this.sendOutput(`✗ Error generating files: ${error.message}`, 'error');
            if (error.stack) {
                this.sendOutput(error.stack, 'error');
            }
        }
    }
    async runMigrations(config, simulation) {
        if (!this._workspaceFolder) {
            return;
        }
        const phases = (0, phaseGenerator_1.getPhaseDefinitions)(config.includeProduct2);
        const selectedPhases = phases.filter(p => config.selectedPhases.includes(p.phaseNumber));
        for (const phase of selectedPhases) {
            const phaseDir = path.join(config.outputDir, `Phase ${phase.phaseNumber}`);
            if (!await fs.pathExists(phaseDir)) {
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
                const result = await (0, sfdmuRunner_1.runSFDMU)(phaseDir, config.sourceOrg.username, config.targetOrg.username, simulation, (data) => {
                    // Send output in real-time as it comes in
                    // Send ALL data immediately - don't filter or trim
                    // This ensures we see everything including progress indicators, partial lines, etc.
                    if (data && data.length > 0) {
                        // Determine line type for better formatting
                        if (data.includes('[ERROR]') || data.includes('ERROR:')) {
                            this.sendOutput(data, 'error');
                        }
                        else if (data.includes('[SUCCESS]') || data.includes('SUCCESS:')) {
                            this.sendOutput(data, 'success');
                        }
                        else if (data.includes('[INFO]') || data.includes('INFO:')) {
                            this.sendOutput(data, 'info');
                        }
                        else {
                            // Send as-is to preserve formatting and progress indicators
                            // This includes partial lines, progress bars, carriage returns, etc.
                            this.sendOutput(data, 'info');
                        }
                    }
                });
                // Also display the full output at the end (in case anything was missed)
                if (result.output) {
                    const outputLines = result.output.split('\n');
                    for (const line of outputLines) {
                        if (line.trim()) {
                            // Determine line type for better formatting
                            if (line.includes('[ERROR]') || line.includes('ERROR:')) {
                                this.sendOutput(line, 'error');
                            }
                            else if (line.includes('[SUCCESS]') || line.includes('SUCCESS:')) {
                                this.sendOutput(line, 'success');
                            }
                            else if (line.includes('[INFO]') || line.includes('INFO:')) {
                                this.sendOutput(line, 'info');
                            }
                            else {
                                this.sendOutput(line, 'info');
                            }
                        }
                    }
                }
                this.sendOutput('', 'info'); // Empty line after output
                this.sendOutput('-'.repeat(60), 'info');
                if (result.success) {
                    this.sendOutput(`✓ Phase ${phase.phaseNumber} completed successfully${result.recordsProcessed ? ` (${result.recordsProcessed} records processed)` : ''}`, 'success');
                }
                else {
                    this.sendOutput(`✗ Phase ${phase.phaseNumber} failed`, 'error');
                    if (result.errors && result.errors.length > 0) {
                        this.sendOutput('Errors:', 'error');
                        result.errors.forEach(err => this.sendOutput(`  • ${err}`, 'error'));
                    }
                }
            }
            catch (error) {
                this.sendOutput('', 'error'); // Empty line
                this.sendOutput(`✗ Error running Phase ${phase.phaseNumber}: ${error.message}`, 'error');
                if (error.stack) {
                    this.sendOutput(error.stack, 'error');
                }
            }
        }
        this.sendOutput('', 'info'); // Empty line for spacing
        this.sendOutput('='.repeat(60), 'info');
        this.sendOutput(simulation
            ? '✓ Simulation complete! Review the output above before running actual migration.'
            : '✓ Migration complete!', simulation ? 'info' : 'success');
        this.sendOutput('='.repeat(60), 'info');
    }
    async handleSaveConfig(config) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }
            await (0, fileUtils_1.saveConfiguration)(config, this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configSaved',
                name: config.configName
            });
        }
        catch (error) {
            this.sendOutput(`Error saving configuration: ${error.message}`, 'error');
        }
    }
    async handleLoadConfig(name) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }
            const config = await (0, fileUtils_1.loadConfiguration)(name, this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configLoaded',
                config: config,
                name: name
            });
        }
        catch (error) {
            this.sendOutput(`Error loading configuration: ${error.message}`, 'error');
        }
    }
    async handleDeleteConfig(name) {
        try {
            if (!this._workspaceFolder) {
                this.sendOutput('Error: No workspace folder open', 'error');
                return;
            }
            await (0, fileUtils_1.deleteConfiguration)(name, this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configDeleted',
                name: name
            });
        }
        catch (error) {
            this.sendOutput(`Error deleting configuration: ${error.message}`, 'error');
        }
    }
    async handleListConfigs() {
        try {
            if (!this._workspaceFolder) {
                this._panel.webview.postMessage({
                    command: 'configList',
                    configs: []
                });
                return;
            }
            const configs = await (0, fileUtils_1.listConfigurations)(this._workspaceFolder);
            this._panel.webview.postMessage({
                command: 'configList',
                configs: configs
            });
        }
        catch (error) {
            this.sendOutput(`Error listing configurations: ${error.message}`, 'error');
            this._panel.webview.postMessage({
                command: 'configList',
                configs: []
            });
        }
    }
    async handleExportConfig(config) {
        try {
            const json = await (0, fileUtils_1.exportConfiguration)(config);
            this._panel.webview.postMessage({
                command: 'configExported',
                config: config
            });
        }
        catch (error) {
            this.sendOutput(`Error exporting configuration: ${error.message}`, 'error');
        }
    }
    async handleImportConfig(json) {
        try {
            const config = await (0, fileUtils_1.importConfiguration)(json);
            this._panel.webview.postMessage({
                command: 'configImported',
                config: config
            });
        }
        catch (error) {
            this.sendOutput(`Error importing configuration: ${error.message}`, 'error');
        }
    }
    async handleRunIndividualPhase(config, phaseNumber, simulation) {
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
            if (!await fs.pathExists(phaseDir)) {
                this.sendOutput(`Phase ${phaseNumber} directory not found: ${phaseDir}`, 'error');
                this.sendOutput(`Please generate phase files first using the "Generate Files" button.`, 'error');
                return;
            }
            // Check if export.json exists
            const exportJsonPath = path.join(phaseDir, 'export.json');
            if (!await fs.pathExists(exportJsonPath)) {
                this.sendOutput(`Phase ${phaseNumber} export.json not found at: ${exportJsonPath}`, 'error');
                this.sendOutput(`Please generate phase files first using the "Generate Files" button.`, 'error');
                return;
            }
            // Get phase definition
            const phases = (0, phaseGenerator_1.getPhaseDefinitions)(config.includeProduct2);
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
            await this.runSFDMUInTerminal(phaseDir, config.sourceOrg.username, config.targetOrg.username, simulation, phaseNumber);
        }
        catch (error) {
            this.sendOutput('', 'error'); // Empty line
            this.sendOutput(`✗ Error running Phase ${phaseNumber}: ${error.message}`, 'error');
            if (error.stack) {
                this.sendOutput(error.stack, 'error');
            }
        }
    }
    async runSFDMUInTerminal(phaseDir, sourceUsername, targetUsername, simulation, phaseNumber) {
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
        vscode.window.showInformationMessage(`Phase ${phaseNumber} command sent to terminal. You can interact with prompts (y/n) directly in the terminal.`, 'OK');
    }
    sendOutput(text, type = 'info') {
        // Use VSCode notifications instead of webview output panel
        const trimmedText = text.trim();
        if (!trimmedText) {
            return; // Skip empty messages
        }
        // Show notifications for important messages
        if (type === 'error') {
            vscode.window.showErrorMessage(trimmedText);
        }
        else if (type === 'success') {
            vscode.window.showInformationMessage(trimmedText);
        }
        else {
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
exports.MigrationPanel = MigrationPanel;
//# sourceMappingURL=migrationPanel.js.map