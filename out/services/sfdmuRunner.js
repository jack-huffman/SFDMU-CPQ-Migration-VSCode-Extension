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
exports.runSFDMU = runSFDMU;
const child_process_1 = require("child_process");
const path = __importStar(require("path"));
async function runSFDMU(phaseDir, sourceUsername, targetUsername, simulation = false, onOutput) {
    // Build command arguments
    const args = [
        'sfdmu',
        'run',
        '--sourceusername', sourceUsername,
        '--targetusername', targetUsername
    ];
    if (simulation) {
        args.push('--simulation');
    }
    return new Promise((resolve) => {
        let stdout = '';
        let stderr = '';
        let hasResolved = false;
        // Use 'sf' as command and pass args array
        // Force unbuffered output by setting environment variables
        const env = {
            ...process.env,
            // Disable buffering to get real-time output
            NODE_NO_WARNINGS: '1', // Suppress the deprecation warning
            PYTHONUNBUFFERED: '1', // If SF CLI uses Python
            FORCE_COLOR: '0', // Disable color codes that might cause issues
            // Force line buffering
            SF_LOG_LEVEL: 'DEBUG', // Enable debug logging if available
            // Try to force unbuffered output
            NODE_OPTIONS: '--no-warnings'
        };
        // Ensure phaseDir is an absolute path
        const absolutePhaseDir = path.resolve(phaseDir);
        // Use shell mode to ensure proper output streaming
        // This helps with programs that buffer output when not in a TTY
        const childProcess = (0, child_process_1.spawn)('sf', args, {
            cwd: absolutePhaseDir, // Use absolute path to ensure we're in the correct directory
            shell: true, // Use shell to get better output streaming
            stdio: ['ignore', 'pipe', 'pipe'],
            env: env
        });
        // Set encoding to get strings directly
        if (childProcess.stdout) {
            childProcess.stdout.setEncoding('utf8');
        }
        if (childProcess.stderr) {
            childProcess.stderr.setEncoding('utf8');
        }
        // Capture stdout - handle data events
        if (childProcess.stdout) {
            childProcess.stdout.on('data', (data) => {
                const text = typeof data === 'string' ? data : data.toString('utf8');
                stdout += text;
                if (onOutput) {
                    // Send output immediately without filtering
                    onOutput(text);
                }
            });
        }
        // Capture stderr
        if (childProcess.stderr) {
            childProcess.stderr.on('data', (data) => {
                const text = typeof data === 'string' ? data : data.toString('utf8');
                stderr += text;
                if (onOutput) {
                    // Send output immediately without filtering
                    onOutput(text);
                }
            });
        }
        childProcess.on('close', (code) => {
            if (hasResolved)
                return;
            hasResolved = true;
            const output = stdout + (stderr ? '\n' + stderr : '');
            // Try to parse output for record counts and errors
            const recordsProcessed = extractRecordCount(output);
            const errors = extractErrors(output);
            // Determine success based on exit code and error presence
            const success = code === 0 && errors.length === 0;
            resolve({
                success,
                recordsProcessed,
                errors: errors.length > 0 ? errors : undefined,
                output
            });
        });
        childProcess.on('error', (error) => {
            if (hasResolved)
                return;
            hasResolved = true;
            const errorOutput = stdout + (stderr ? '\n' + stderr : '') + '\n' + error.message;
            const errors = extractErrors(errorOutput);
            resolve({
                success: false,
                errors: errors.length > 0 ? errors : [error.message],
                output: errorOutput
            });
        });
        // Handle process exit (in case close doesn't fire)
        childProcess.on('exit', (code) => {
            // Exit is handled by close event
        });
    });
}
function extractRecordCount(output) {
    // Look for patterns like "Records processed: 123" or "Total records: 456"
    const patterns = [
        /Records?\s+processed[:\s]+(\d+)/i,
        /Total\s+records?[:\s]+(\d+)/i,
        /(\d+)\s+records?\s+processed/i
    ];
    for (const pattern of patterns) {
        const match = output.match(pattern);
        if (match) {
            return parseInt(match[1], 10);
        }
    }
    return undefined;
}
function extractErrors(output) {
    const errors = [];
    // Look for ERROR lines
    const errorLines = output.split('\n').filter(line => line.includes('[ERROR]') ||
        line.includes('ERROR:') ||
        line.match(/^ERROR\s+/i));
    for (const line of errorLines) {
        // Extract error message (remove [ERROR] prefix)
        const errorMsg = line
            .replace(/\[ERROR\]/gi, '')
            .replace(/^ERROR:\s*/i, '')
            .replace(/^ERROR\s+/i, '')
            .trim();
        if (errorMsg) {
            errors.push(errorMsg);
        }
    }
    return errors;
}
//# sourceMappingURL=sfdmuRunner.js.map