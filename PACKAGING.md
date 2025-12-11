# Packaging the SFDMU CPQ Migration Extension

This guide explains how to package the extension into a VSIX file that can be shared with coworkers or published on your own website.

## Prerequisites

1. **Install vsce** (Visual Studio Code Extensions CLI tool):
   ```bash
   npm install -g @vscode/vsce
   ```
   
   If you encounter npm cache issues, try:
   ```bash
   npm cache clean --force
   npm install -g @vscode/vsce
   ```

2. **Set your Publisher ID and Repository**:
   - Open `package.json`
   - Replace `"publisher": "your-publisher-id"` with your actual publisher ID
     - A publisher ID is a unique identifier (e.g., your GitHub username, company name, or personal identifier)
     - It should be lowercase, alphanumeric, and may contain hyphens (e.g., `jackhuffman`, `mycompany`, `sfdmu-tools`)
   - Replace the repository URL with your actual repository (if you have one):
     - Update `"url": "https://github.com/your-username/your-repo.git"` with your repository URL
     - If you don't have a repository, you can use a placeholder URL or remove the repository field (though vsce may warn about it)

## Packaging Steps

1. **Compile the TypeScript code** (if not already compiled):
   ```bash
   cd vscode-extension
   npm run compile
   ```

2. **Package the extension**:
   ```bash
   npm run package
   ```
   
   Or use vsce directly:
   ```bash
   vsce package
   ```

3. **The VSIX file will be created** in the `vscode-extension` directory:
   - File name: `sfdmu-cpq-migration-0.1.0.vsix`

## Sharing the Extension

### Option 1: Share the VSIX file directly
- Send the `.vsix` file to your coworkers
- They can install it by:
  1. Opening VS Code
  2. Going to Extensions view (Ctrl+Shift+X / Cmd+Shift+X)
  3. Clicking the "..." menu at the top
  4. Selecting "Install from VSIX..."
  5. Choosing the `.vsix` file

### Option 2: Host on your website
- Upload the `.vsix` file to your website
- Provide a download link
- Users can download and install it using the same method as above

### Option 3: Publish to VS Code Marketplace (optional)
If you want to publish to the official marketplace:
1. Create a publisher at: https://marketplace.visualstudio.com/manage/publishers/
2. Get a Personal Access Token from Azure DevOps with Marketplace (Manage) scope
3. Login with vsce: `vsce login <publisher-id>`
4. Publish: `vsce publish`

## Files Included in Package

The `.vscodeignore` file controls what gets excluded from the package:
- Source TypeScript files (`src/**`)
- Development files (`.vscode/**`, `tsconfig.json`)
- Source maps (`**/*.map`)
- Node modules (automatically excluded)
- Only compiled JavaScript files in `out/` are included

## Updating the Version

Before packaging a new version:
1. Update the `version` field in `package.json` (e.g., `0.1.0` → `0.1.1`)
2. Run `npm run package` again
3. A new VSIX file will be created with the updated version number

## Troubleshooting

- **"publisher is required"**: Make sure you've set the `publisher` field in `package.json`
- **"vsce: command not found"**: Install vsce globally or use `npx vsce package`
- **npm cache errors**: Run `npm cache clean --force` and try again

