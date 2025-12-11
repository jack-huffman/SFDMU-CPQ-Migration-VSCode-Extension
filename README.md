# SFDMU CPQ Migration VSCode Extension

A VSCode extension that provides a visual interface for configuring and executing SFDMU CPQ migrations.

## Features

- **Visual Configuration UI**: Webview-based interface for configuring migrations
- **Phase Selection**: Select which phases to include in the migration
- **Product2 Option**: Toggle to include/exclude Product2 records
- **Org Integration**: Automatically fetch orgs from Salesforce CLI
- **Custom Filters**: Add custom WHERE clauses for specific objects
- **Configuration Management**: Save, load, export, and import migration configurations
- **Generate & Run**: Generate phase files and optionally run SFDMU migrations
- **Simulation Mode**: Test migrations with `--simulation` flag

## Requirements

- VSCode 1.80.0 or higher
- Salesforce CLI (sf) installed and configured
- SFDMU plugin for Salesforce CLI
- Node.js 18+ (for development)

## Installation

1. Open the extension folder in VSCode
2. Run `npm install` to install dependencies
3. Press F5 to launch a new Extension Development Host window
4. In the new window, open the Command Palette (Cmd+Shift+P / Ctrl+Shift+P)
5. Run "SFDMU CPQ: Open Migration Panel"

## Usage

1. Open the migration panel using the command palette
2. Configure your migration:
   - Select phases to include
   - Choose whether to include Product2 records
   - Select source and target orgs (or enter manually)
   - Choose DML operation (Insert, Update, Upsert, etc.)
   - Add custom filters if needed
   - Set output directory
3. Click "Generate Files" to create phase files, or "Generate & Run" to also execute migrations
4. Use "Run Simulation" to test migrations without making changes

## Configuration Management

- **Save**: Enter a configuration name and click "Save" to store the current settings
- **Load**: Select a saved configuration from the dropdown
- **Export**: Export configuration as JSON to clipboard
- **Import**: Paste JSON configuration to load settings

## Development

### Building

```bash
npm run compile
```

### Watching for Changes

```bash
npm run watch
```

### Packaging

```bash
vsce package
```

## Project Structure

```
vscode-extension/
├── src/
│   ├── extension.ts              # Extension entry point
│   ├── webview/
│   │   ├── migrationPanel.ts     # Webview panel management
│   │   └── ui/
│   │       ├── index.html        # Webview HTML
│   │       ├── styles.css        # UI styles
│   │       └── script.js         # Webview logic
│   ├── services/
│   │   ├── phaseGenerator.ts     # Phase file generation
│   │   ├── sfdmuRunner.ts       # SFDMU execution
│   │   └── orgService.ts         # SF CLI integration
│   ├── models/
│   │   └── migrationConfig.ts    # TypeScript interfaces
│   └── utils/
│       └── fileUtils.ts          # File operations
├── package.json
└── tsconfig.json
```

## License

MIT

