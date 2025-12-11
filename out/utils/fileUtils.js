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
exports.getConfigDir = getConfigDir;
exports.saveConfiguration = saveConfiguration;
exports.loadConfiguration = loadConfiguration;
exports.listConfigurations = listConfigurations;
exports.deleteConfiguration = deleteConfiguration;
exports.exportConfiguration = exportConfiguration;
exports.importConfiguration = importConfiguration;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const CONFIG_DIR = path.join('.vscode', 'sfdmu-cpq', 'configs');
async function getConfigDir(workspaceFolder) {
    const workspacePath = workspaceFolder.uri.fsPath;
    const configPath = path.join(workspacePath, CONFIG_DIR);
    await fs.ensureDir(configPath);
    return configPath;
}
async function saveConfiguration(config, workspaceFolder) {
    const configDir = await getConfigDir(workspaceFolder);
    const configName = config.configName || 'unnamed-config';
    const safeName = configName.replace(/[^a-zA-Z0-9-_]/g, '_');
    const configPath = path.join(configDir, `${safeName}.json`);
    await fs.writeJson(configPath, config, { spaces: 2 });
}
async function loadConfiguration(configName, workspaceFolder) {
    const configDir = await getConfigDir(workspaceFolder);
    const configPath = path.join(configDir, `${configName}.json`);
    if (!await fs.pathExists(configPath)) {
        throw new Error(`Configuration "${configName}" not found`);
    }
    return await fs.readJson(configPath);
}
async function listConfigurations(workspaceFolder) {
    const configDir = await getConfigDir(workspaceFolder);
    if (!await fs.pathExists(configDir)) {
        return [];
    }
    const files = await fs.readdir(configDir);
    return files
        .filter((file) => file.endsWith('.json'))
        .map((file) => path.basename(file, '.json'));
}
async function deleteConfiguration(configName, workspaceFolder) {
    const configDir = await getConfigDir(workspaceFolder);
    const configPath = path.join(configDir, `${configName}.json`);
    if (await fs.pathExists(configPath)) {
        await fs.remove(configPath);
    }
}
async function exportConfiguration(config) {
    return JSON.stringify(config, null, 2);
}
async function importConfiguration(jsonString) {
    try {
        return JSON.parse(jsonString);
    }
    catch (error) {
        throw new Error('Invalid JSON format');
    }
}
//# sourceMappingURL=fileUtils.js.map