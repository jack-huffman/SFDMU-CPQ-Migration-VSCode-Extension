"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOrgList = getOrgList;
exports.getOrgDetails = getOrgDetails;
const child_process_1 = require("child_process");
const util_1 = require("util");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
async function getOrgList() {
    try {
        const { stdout, stderr } = await execAsync('sf org list --json', {
            maxBuffer: 10 * 1024 * 1024 // 10MB buffer
        });
        // SF CLI sometimes outputs JSON to stderr, check both
        const jsonOutput = stdout || stderr;
        if (!jsonOutput || jsonOutput.trim() === '') {
            return [];
        }
        const parsed = JSON.parse(jsonOutput);
        // Handle different response structures
        // SF CLI v2+ wraps results in a 'result' property with status
        let orgData;
        if (parsed.result) {
            orgData = parsed.result;
        }
        else {
            orgData = parsed;
        }
        const orgs = [];
        // Process 'other' orgs (most common in newer SF CLI versions)
        if (orgData.other && Array.isArray(orgData.other)) {
            for (const org of orgData.other) {
                if (org.username) {
                    orgs.push({
                        alias: org.alias || org.username,
                        username: org.username,
                        instanceUrl: org.instanceUrl || 'https://login.salesforce.com'
                    });
                }
            }
        }
        // Process non-scratch orgs
        if (orgData.nonScratchOrgs && Array.isArray(orgData.nonScratchOrgs)) {
            for (const org of orgData.nonScratchOrgs) {
                if (org.username) {
                    orgs.push({
                        alias: org.alias || org.username,
                        username: org.username,
                        instanceUrl: org.instanceUrl || 'https://login.salesforce.com'
                    });
                }
            }
        }
        // Process scratch orgs
        if (orgData.scratchOrgs && Array.isArray(orgData.scratchOrgs)) {
            for (const org of orgData.scratchOrgs) {
                if (org.username) {
                    orgs.push({
                        alias: org.alias || org.username,
                        username: org.username,
                        instanceUrl: org.instanceUrl || 'https://test.salesforce.com'
                    });
                }
            }
        }
        // Also check for direct array format (some SF CLI versions)
        if (Array.isArray(orgData) && orgData.length > 0) {
            for (const org of orgData) {
                if (org.username) {
                    orgs.push({
                        alias: org.alias || org.username,
                        username: org.username,
                        instanceUrl: org.instanceUrl || 'https://login.salesforce.com'
                    });
                }
            }
        }
        // Sort orgs alphabetically by alias (or username if no alias)
        orgs.sort((a, b) => {
            const aName = (a.alias || a.username).toLowerCase();
            const bName = (b.alias || b.username).toLowerCase();
            return aName.localeCompare(bName);
        });
        return orgs;
    }
    catch (error) {
        // If SF CLI is not available or command fails, return empty array
        if (error.code === 'ENOENT' || error.message.includes('not found')) {
            throw new Error('Salesforce CLI (sf) is not installed or not in PATH');
        }
        // Log the actual error for debugging
        console.error('Error fetching org list:', error.message);
        if (error.stdout)
            console.error('stdout:', error.stdout);
        if (error.stderr)
            console.error('stderr:', error.stderr);
        throw new Error(`Failed to fetch org list: ${error.message}`);
    }
}
async function getOrgDetails(alias) {
    try {
        const { stdout } = await execAsync(`sf org display --target-org "${alias}" --json`);
        const result = JSON.parse(stdout);
        if (!result.result) {
            throw new Error(`No org found with alias: ${alias}`);
        }
        return {
            alias: result.result.alias || result.result.username,
            username: result.result.username,
            instanceUrl: result.result.instanceUrl,
            accessToken: result.result.accessToken
        };
    }
    catch (error) {
        if (error.code === 'ENOENT') {
            throw new Error('Salesforce CLI (sf) is not installed or not in PATH');
        }
        throw new Error(`Failed to fetch org details: ${error.message}`);
    }
}
//# sourceMappingURL=orgService.js.map