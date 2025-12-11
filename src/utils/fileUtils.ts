import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { MigrationConfig } from '../models/migrationConfig';

const CONFIG_DIR = path.join('.vscode', 'sfdmu-cpq', 'configs');

// Helper function to check if path exists
async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function getConfigDir(workspaceFolder: vscode.WorkspaceFolder): Promise<string> {
  const workspacePath = workspaceFolder.uri.fsPath;
  const configPath = path.join(workspacePath, CONFIG_DIR);
  await fs.mkdir(configPath, { recursive: true });
  return configPath;
}

export async function saveConfiguration(
  config: MigrationConfig,
  workspaceFolder: vscode.WorkspaceFolder
): Promise<void> {
  const configDir = await getConfigDir(workspaceFolder);
  const configName = config.configName || 'unnamed-config';
  const safeName = configName.replace(/[^a-zA-Z0-9-_]/g, '_');
  const configPath = path.join(configDir, `${safeName}.json`);
  
  await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf8');
}

export async function loadConfiguration(
  configName: string,
  workspaceFolder: vscode.WorkspaceFolder
): Promise<MigrationConfig> {
  const configDir = await getConfigDir(workspaceFolder);
  const configPath = path.join(configDir, `${configName}.json`);
  
  if (!await pathExists(configPath)) {
    throw new Error(`Configuration "${configName}" not found`);
  }
  
  const content = await fs.readFile(configPath, 'utf8');
  return JSON.parse(content) as MigrationConfig;
}

export async function listConfigurations(
  workspaceFolder: vscode.WorkspaceFolder
): Promise<string[]> {
  const configDir = await getConfigDir(workspaceFolder);
  
  if (!await pathExists(configDir)) {
    return [];
  }
  
    const files = await fs.readdir(configDir);
    return files
      .filter((file: string) => file.endsWith('.json'))
      .map((file: string) => path.basename(file, '.json'));
}

export async function deleteConfiguration(
  configName: string,
  workspaceFolder: vscode.WorkspaceFolder
): Promise<void> {
  const configDir = await getConfigDir(workspaceFolder);
  const configPath = path.join(configDir, `${configName}.json`);
  
  if (await pathExists(configPath)) {
    await fs.unlink(configPath);
  }
}

export async function exportConfiguration(config: MigrationConfig): Promise<string> {
  return JSON.stringify(config, null, 2);
}

export async function importConfiguration(jsonString: string): Promise<MigrationConfig> {
  try {
    return JSON.parse(jsonString) as MigrationConfig;
  } catch (error) {
    throw new Error('Invalid JSON format');
  }
}

