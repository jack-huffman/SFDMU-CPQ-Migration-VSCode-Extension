import * as vscode from 'vscode';
import { MigrationPanel } from './webview/migrationPanel';

export function activate(context: vscode.ExtensionContext) {

    // Register command to open migration panel
    const disposable = vscode.commands.registerCommand(
        'sfdmu-cpq.openMigrationPanel',
        () => {
            MigrationPanel.createOrShow(context.extensionUri);
        }
    );

    context.subscriptions.push(disposable);
}

export function deactivate() {}

