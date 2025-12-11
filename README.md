# SFDMU CPQ Migration VSCode Extension

A comprehensive Visual Studio Code extension that provides a visual interface for configuring and executing SFDMU (Salesforce Data Move Utility) CPQ (Configure, Price, Quote) configuration migrations between Salesforce orgs. This tool simplifies the complex process of migrating CPQ configuration data by organizing migrations into logical phases based on expert-recommended best practices.

## Table of Contents

- [Getting Started](#getting-started)
- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Usage Guide](#usage-guide)
- [Migration Phases](#migration-phases)
- [Configuration Options](#configuration-options)
- [External IDs and Relationships](#external-ids-and-relationships)
- [Best Practices](#best-practices)
- [Troubleshooting](#troubleshooting)
- [Development](#development)

## Getting Started

### Prerequisites

Before using this extension, ensure you have:

1. **Visual Studio Code** 1.80.0 or higher
2. **Salesforce CLI (sf)** installed and configured
   - Install from: https://developer.salesforce.com/tools/salesforcecli
   - Verify installation: `sf --version`
3. **SFDMU Plugin** for Salesforce CLI
   - Install: `sf plugins install sfdmu`
   - Verify: `sf plugins list` (should show `@forcedotcom/sfdmu`)
4. **Authorized Salesforce Orgs** in your Salesforce CLI
   - Authorize orgs: `sf org login web --alias <alias>`
   - List orgs: `sf org list`

### Quick Start

1. **Install the Extension**
   - Open VS Code
   - Go to Extensions view (Cmd+Shift+X / Ctrl+Shift+X)
   - Search for "SFDMU CPQ Migration"
   - Click Install

2. **Open the Migration Panel**
   - Press `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux)
   - Type "SFDMU CPQ: Open Migration Panel"
   - Press Enter

3. **Configure Your First Migration**
   - Select your source and target orgs
   - Choose which phases to migrate (start with Phase 1)
   - Click "Generate Migration Phases"
   - Review the generated files in the output directory
   - Run Phase 1 in simulation mode to test

4. **Execute the Migration**
   - After successful simulation, run each phase individually
   - Mark phases as complete as you progress
   - Monitor progress in the terminal

## Features

### Visual Configuration Interface
- **Webview-based UI**: Intuitive interface for configuring migrations without editing JSON files
- **Collapsible Sections**: Organized UI with expandable/collapsible sections for better navigation
- **Real-time Validation**: Immediate feedback on configuration errors

### Phase Management
- **11 Pre-configured Phases**: Expert-recommended migration order based on Salto CPQ best practices
- **Selective Phase Execution**: Choose which phases to include in your migration
- **Phase Completion Tracking**: Mark phases as complete and persist state in configurations
- **Individual Phase Execution**: Run phases one at a time with full control

### Org Integration
- **Automatic Org Discovery**: Automatically fetches authorized orgs from Salesforce CLI
- **Manual Org Entry**: Option to manually enter org credentials (username, instance URL, access token)
- **Sorted Org Lists**: Alphabetically sorted org dropdowns for easy selection

### Product2 Handling
- **Flexible Product2 Migration**: Option to include or exclude Product2 records
- **External ID Matching**: When Product2 is excluded, configuration records match to existing products via ProductCode
- **Automatic Exclusion Management**: Product2 is automatically added/removed from excluded objects based on your selection

### Query Filtering
- **Last Modified Date Filter**: Filter records by `LastModifiedDate` for incremental migrations
- **Custom WHERE Clauses**: Add custom filters for specific objects
- **Multiple Filters**: Apply multiple filters to the same or different objects

### Excluded Objects Management
- **Default Excluded Objects**: Pre-configured list of transactional objects to exclude
- **Customizable Exclusion List**: Edit the excluded objects list to match your needs
- **Automatic Product2 Handling**: Product2 is automatically managed based on inclusion setting

### Configuration Management
- **Save Configurations**: Save migration settings with custom names
- **Load Configurations**: Quickly load previously saved configurations
- **Export/Import**: Export configurations as JSON or import from clipboard
- **Persistent State**: Phase completion status is saved with configurations

### DML Operations
- **Multiple Operation Types**: Support for Insert, Update, Upsert, Delete, DeleteHierarchy, DeleteSource
- **Simulation Mode**: Test migrations without making changes to the target org
- **Interactive Prompts**: Full terminal integration for responding to SFDMU prompts

### File Generation
- **Automatic Phase File Generation**: Creates properly structured `export.json` files for each phase
- **Organized Output**: Each phase in its own numbered folder (e.g., `Phase 1/export.json`)
- **Regeneration Detection**: Button text changes to "Regenerate Migration Phases" when files already exist

## Requirements

- **VSCode**: 1.80.0 or higher
- **Salesforce CLI**: Latest version with SFDMU plugin installed
- **Node.js**: 18+ (for development only)
- **Salesforce Orgs**: Source and target orgs must be authorized in Salesforce CLI

## Installation

### From VSIX File

1. Download the `.vsix` file
2. Open VS Code
3. Go to Extensions view (Cmd+Shift+X / Ctrl+Shift+P)
4. Click the "..." menu at the top
5. Select "Install from VSIX..."
6. Choose the downloaded `.vsix` file

### From Source (Development)

1. Clone the repository
2. Open the `vscode-extension` folder in VS Code
3. Run `npm install` to install dependencies
4. Press F5 to launch Extension Development Host
5. In the new window, open Command Palette and run "SFDMU CPQ: Open Migration Panel"

## Usage Guide

### Step 1: Configure Migration Settings

#### Phase Selection
- Expand the "Phases" section
- Check/uncheck phases to include in your migration
- Phases are numbered 1-11 and should generally be run in order
- See [Migration Phases](#migration-phases) for details on each phase

#### Product2 Migration
- **Include Product2**: Check this if you want to migrate Product2 records
- **Exclude Product2** (default): Configuration records will match to existing Product2 records via ProductCode
  - **Important**: ProductCode must be marked as an External ID field in the target org

#### Org Configuration
- **Source Org**: The org you're migrating FROM
- **Target Org**: The org you're migrating TO
- **Auto-fill from CLI**: Select an org from the dropdown to auto-populate credentials
- **Manual Entry**: Enter username, instance URL, and optional access token manually

#### DML Operation
- **Upsert** (recommended): Updates existing records or inserts new ones
- **Insert**: Only inserts new records (fails if record exists)
- **Update**: Only updates existing records (fails if record doesn't exist)
- **Delete**: Deletes records
- **DeleteHierarchy**: Deletes records and their children
- **DeleteSource**: Deletes records from source org after migration

#### Query Filters
- **Last Modified Date**: Filter records modified on or after this date (useful for incremental migrations)
- **Custom Filters**: Add WHERE clauses for specific objects
  - Example: `LastModifiedBy.Name = 'John Doe'`
  - Example: `SBQQ__Active__c = true`

#### Excluded Objects
- **Default Objects**: Pre-populated with transactional objects (Account, Order, OrderItem, etc.)
- **Customization**: Edit the list (one object per line) to exclude additional objects
- **Product2 Auto-handling**: Product2 is automatically added/removed based on "Include Product2" setting

#### Output Directory
- **Default**: `cpq-config-only-migration`
- **Custom Path**: Specify a relative or absolute path
- **Phase Folders**: Each phase will be created in its own folder (e.g., `Phase 1/`, `Phase 2/`)

### Step 2: Generate Migration Phases

1. Click **"Generate Migration Phases"** button
2. The extension will:
   - Create the output directory structure
   - Generate `export.json` files for each selected phase
   - Populate org connection details
   - Configure SOQL queries with proper external IDs
   - Set excluded objects
3. Review the generated files in your workspace

### Step 3: Run Migrations

#### Simulation Mode (Recommended First Step)
1. Expand "Run Individual Phases" section
2. Click **"Run Simulation"** for Phase 1
3. A terminal will open showing SFDMU output
4. Review the simulation results
5. Respond to any interactive prompts in the terminal

#### Real Migration
1. After successful simulation, click **"Run"** for Phase 1
2. Monitor progress in the terminal
3. Mark the phase as complete when finished
4. Proceed to the next phase
5. Repeat until all phases are complete

#### Phase Completion
- Click the checkbox next to a phase to mark it complete
- Completed phases show a checkmark and strikethrough
- Run buttons are disabled for completed phases
- Completion status is saved with your configuration

### Step 4: Save Configuration

1. Enter a configuration name (e.g., "Production to Sandbox")
2. Click **"Save"**
3. Configuration is saved and can be loaded later
4. Phase completion status is included in saved configurations

## Migration Phases

The extension organizes CPQ migrations into 11 phases based on expert-recommended best practices. Each phase contains related objects that should be migrated together to maintain referential integrity.

### Phase 1: Pricebook & Product Configuration
**Objects**: `PriceBook2`, `SBQQ__ProductFeature__c`, `SBQQ__ProductOption__c`, `SBQQ__ConfigurationAttribute__c`, `SBQQ__Dimension__c`, `SBQQ__Cost__c`, `SBQQ__DiscountCategory__c`, `SBQQ__SolutionGroup__c`, `SBQQ__Theme__c`, `SBQQ__CustomScript__c`, `SBQQ__LookupData__c`, `SBQQ__DiscountSchedule__C`

**Description**: Foundation objects including Pricebook, Product Features, Product Options, Configuration Attributes, Price Dimensions, and Costs.

**Notes**:
- Standard Price Book is automatically excluded (`IsStandard = false`)
- Product2 records are NOT migrated by default (must exist in target org)
- ProductCode must be marked as External ID in target org
- Product2 can be included if "Include Product2" is checked

### Phase 2: Product Rules
**Objects**: `SBQQ__ProductRule__c`, `SBQQ__ErrorCondition__c`, `SBQQ__LookupQuery__c`, `SBQQ__ProductAction__c`

**Description**: Product rules with their child objects (Error Conditions, Lookup Queries, Product Actions).

**Notes**:
- Product Rule is migrated first
- ErrorCondition, LookupQuery (for Product Rule), and ProductAction have Master-Detail relationships to ProductRule
- LookupQueries in this phase are filtered to Product Rule type

### Phase 3: Configuration Rules & Price Rules
**Objects**: `SBQQ__ConfigurationRule__c`, `SBQQ__PriceRule__c`, `SBQQ__PriceCondition__c`, `SBQQ__PriceAction__c`, `SBQQ__LookupQuery__c`

**Description**: Configuration rules and price rules with their conditions and actions.

**Notes**:
- Configuration Rule and Price Rule are migrated first
- Price Conditions, Price Actions, and LookupQueries have Master-Detail relationships to PriceRule
- LookupQueries in this phase are filtered to Price Rule type (different from Phase 2)

### Phase 4: Template Contents & Quote Templates
**Objects**: `SBQQ__TemplateContent__c`, `SBQQ__QuoteTemplate__c`

**Description**: Template content and quote template structure.

**Notes**:
- Template Content is migrated before Quote Templates
- Templates may reference template content

### Phase 5: Line Columns & Template Sections
**Objects**: `SBQQ__LineColumn__c`, `SBQQ__TemplateSection__c`

**Description**: Line columns and template sections.

**Notes**:
- Migrated after Quote Templates
- Template Section has Master-Detail relationship to Quote Template

### Phase 6: Additional Product Configuration
**Objects**: `SBQQ__OptionConstraint__c`, `SBQQ__UpgradeSource__c`, `SBQQ__SummaryVariable__c`

**Description**: Option constraints, upgrade sources, and summary variables.

**Notes**:
- These objects support product configuration
- Migrated after core product and rule objects
- Summary Variables are used by Product Rules and Price Rules

### Phase 7: Discounts & Block Pricing
**Objects**: `SBQQ__DiscountTier__c`, `SBQQ__BlockPrice__c`

**Description**: Discount tiers and block prices.

**Notes**:
- Discount Tier has Master-Detail relationship to Discount Schedule (Phase 1)
- Block Price depends on Price Book and Product

### Phase 8: Quote Process Configuration
**Objects**: `SBQQ__QuoteProcess__c`, `SBQQ__ProcessInput__c`, `SBQQ__ProcessInputCondition__c`

**Description**: Quote process and related input objects.

**Notes**:
- Process Input has Master-Detail relationship to Quote Process
- Process Input Condition has Master-Detail relationship to Process Input

### Phase 9: Custom Actions & Filters
**Objects**: `SBQQ__CustomAction__c`, `SBQQ__CustomActionCondition__c`, `SBQQ__SearchFilter__c`

**Description**: Custom actions and their related objects.

**Notes**:
- Custom Action Condition has Master-Detail relationship to Custom Action

### Phase 10: Import/Export Configuration
**Objects**: `SBQQ__ImportFormat__c`, `SBQQ__ImportColumn__c`

**Description**: Import format and column definitions.

**Notes**:
- Import Column has Master-Detail relationship to Import Format

### Phase 11: Localization
**Objects**: `SBQQ__Localization__c`

**Description**: Translations and localized content (Final Phase).

**Notes**:
- **Must be migrated last** after all referenced objects exist
- This object references many other CPQ objects

## Configuration Options

### Migration Configuration

The extension saves all configuration settings, including:

- **Selected Phases**: Which phases to include in the migration
- **Completed Phases**: Which phases have been marked as complete
- **Include Product2**: Whether to migrate Product2 records
- **Source Org**: Connection details for source org
- **Target Org**: Connection details for target org
- **DML Operation**: Insert, Update, Upsert, Delete, etc.
- **Modified Since**: Date filter for incremental migrations
- **Custom Filters**: Object-specific WHERE clauses
- **Excluded Objects**: List of objects to exclude from migration
- **Output Directory**: Where to generate phase files
- **Configuration Name**: Name for saving/loading configurations

### Saving Configurations

1. Configure all migration settings
2. Enter a descriptive name in "Configuration Name" field
3. Click "Save"
4. Configuration is stored and can be loaded later

### Loading Configurations

1. Select a saved configuration from the "Load Configuration" dropdown
2. All settings are restored, including:
   - Phase selections
   - Org credentials
   - Filters and excluded objects
   - Phase completion status
3. Configuration name is auto-populated for easy updates

### Exporting/Importing Configurations

- **Export**: Click "Export" to copy configuration JSON to clipboard
- **Import**: Paste JSON into the import field and click "Import"
- Useful for sharing configurations between team members or environments

## External IDs and Relationships

The extension automatically configures external IDs for each object to ensure proper record matching between source and target orgs. Understanding these relationships is crucial for successful migrations.

### Composite External IDs

Many CPQ objects use composite external IDs (multiple fields combined) to uniquely identify records:

- **Product Option**: `SBQQ__ProductCode__c;SBQQ__OptionalSKU__r.ProductCode`
- **Option Constraint**: `SBQQ__ConstrainedOption__r.SBQQ__ProductCode__c;SBQQ__ConfiguredSKU__r.ProductCode`
- **Upgrade Source**: `SBQQ__SourceProduct__r.ProductCode;SBQQ__UpgradeProduct__r.ProductCode`
- **Product Action**: `SBQQ__Rule__r.Name;SBQQ__Product__r.ProductCode`

### Product2 Matching

When Product2 is **excluded** from migration:
- Configuration records match to existing Product2 records via `ProductCode`
- **Critical**: ProductCode must be marked as an External ID field in the target org
- The extension uses formula fields and relationships to match products:
  - `SBQQ__ProductCode__c` (formula field on Product Option)
  - `SBQQ__Product__r.ProductCode` (relationship traversal)

### Relationship Traversal

The extension automatically includes relationship fields in SOQL queries to enable external ID matching:
- Example: `SBQQ__Product__r.ProductCode` requires both `SBQQ__Product__c` and the relationship traversal

### Master-Detail Relationships

Objects with Master-Detail relationships must be migrated after their parent:
- ErrorCondition → ProductRule (Phase 2)
- PriceCondition → PriceRule (Phase 3)
- TemplateSection → QuoteTemplate (Phase 5)
- DiscountTier → DiscountSchedule (Phase 7)
- ProcessInput → QuoteProcess (Phase 8)
- CustomActionCondition → CustomAction (Phase 9)
- ImportColumn → ImportFormat (Phase 10)
- OptionConstraint → ProductOption (Phase 6)

## Best Practices

### 1. Always Start with Simulation
- Run each phase in simulation mode first
- Review the results before executing real migrations
- Check for missing parent records or relationship issues

### 2. Migrate Phases in Order
- Phases are designed to be run sequentially (1 → 11)
- Each phase depends on previous phases
- Skipping phases may cause relationship errors

### 3. Use Incremental Migrations
- Set "Last Modified Date" filter for incremental updates
- Only migrate records changed since last migration
- Reduces migration time and risk

### 4. Exclude Transactional Objects
- Default excluded objects list prevents accidental migration of transactional data
- Only migrate configuration objects, not quotes, orders, or opportunities
- Customize excluded objects list if needed

### 5. Mark Phases as Complete
- Mark phases as complete after successful migration
- Completion status is saved with configurations
- Helps track migration progress

### 6. Save Configurations
- Save configurations with descriptive names
- Include environment names (e.g., "Prod to Sandbox")
- Makes it easy to repeat migrations or migrate to multiple targets

### 7. Verify ProductCode External ID
- Before excluding Product2, ensure ProductCode is marked as External ID in target org
- Without External ID, configuration records cannot match to products
- Check: Setup → Object Manager → Product → Fields & Relationships → ProductCode → Field Details

### 8. Test in Sandbox First
- Always test migrations in a sandbox before production
- Use simulation mode extensively
- Verify data integrity after each phase

### 9. Monitor Terminal Output
- Watch for SFDMU warnings and errors
- Respond to interactive prompts (e.g., "Parent records not found, run anyways?")
- Review record counts and processing statistics

### 10. Handle Missing Parent Records
- SFDMU may prompt about missing parent records
- Review the list carefully
- Some missing parents may be expected (e.g., if Product2 is excluded)
- Use "run anyways" only if you understand the implications

## Troubleshooting

### Common Issues

#### "Missing parent records" Error
**Problem**: SFDMU reports missing parent records for lookups.

**Solutions**:
- Verify parent objects were migrated in earlier phases
- Check that Product2 records exist in target org (if Product2 is excluded)
- Ensure ProductCode is marked as External ID in target org
- Review the missing records list - some may be expected

#### "Didn't understand relationship" Error
**Problem**: SOQL query fails with relationship field error.

**Solutions**:
- The extension should handle this automatically
- Ensure both the lookup field and relationship traversal are in the query
- Example: Both `SBQQ__Product__c` and `SBQQ__Product__r.ProductCode` must be selected

#### Org Dropdowns Are Empty
**Problem**: Source/Target org dropdowns show no orgs.

**Solutions**:
- Verify orgs are authorized: `sf org list`
- Re-authorize orgs if needed: `sf org login web --alias <alias>`
- Check Salesforce CLI is installed: `sf --version`
- Try refreshing the extension (close and reopen panel)

#### Phase Files Not Generated
**Problem**: Clicking "Generate Migration Phases" doesn't create files.

**Solutions**:
- Check for error notifications in VS Code
- Verify output directory path is valid
- Ensure you have write permissions to the output directory
- Check VS Code Output panel for detailed error messages

#### Product2 Matching Fails
**Problem**: Configuration records can't match to Product2 in target org.

**Solutions**:
- Verify ProductCode is marked as External ID in target org
- Check that ProductCode values match between source and target
- Review ProductCode formula fields (e.g., `SBQQ__ProductCode__c` on Product Option)
- Consider including Product2 in migration if matching is problematic

#### Terminal Doesn't Show Output
**Problem**: Terminal opens but shows no SFDMU output.

**Solutions**:
- Wait a few seconds - SFDMU may take time to start
- Check that SFDMU plugin is installed: `sf plugins list`
- Verify org credentials are correct
- Try running SFDMU manually from command line to test

#### Configuration Not Saving
**Problem**: Saved configuration doesn't appear in dropdown.

**Solutions**:
- Ensure configuration name is not empty
- Check VS Code workspace is open (configurations are workspace-specific)
- Try refreshing: close and reopen the panel
- Check VS Code Output panel for errors

#### "Command in progress" Stuck
**Problem**: Migration appears stuck on "Command in progress..."

**Solutions**:
- Check the terminal window - SFDMU may be waiting for input
- Look for interactive prompts in the terminal
- Large migrations may take time - be patient
- Check SFDMU logs for detailed progress

### Getting Help

1. **Check SFDMU Documentation**: https://help.sfdmu.com/
2. **Review Terminal Output**: Most errors include detailed messages
3. **Enable Debug Logging**: Set `SF_LOG_LEVEL=DEBUG` in terminal
4. **Test Manually**: Try running SFDMU from command line to isolate issues
5. **Check Salesforce CLI**: Ensure CLI and SFDMU plugin are up to date

## Development

### Project Structure

```
vscode-extension/
├── src/
│   ├── extension.ts              # Extension entry point
│   ├── webview/
│   │   ├── migrationPanel.ts     # Webview panel management
│   │   └── ui/
│   │       ├── index.html        # Webview HTML structure
│   │       ├── styles.css        # UI styles
│   │       └── script.js         # Webview JavaScript logic
│   ├── services/
│   │   ├── phaseGenerator.ts     # Phase file generation logic
│   │   ├── sfdmuRunner.ts        # SFDMU execution (deprecated - uses Terminal API)
│   │   └── orgService.ts         # Salesforce CLI org integration
│   ├── models/
│   │   └── migrationConfig.ts    # TypeScript interfaces and types
│   └── utils/
│       └── fileUtils.ts          # Configuration file operations
├── package.json                  # Extension manifest
├── tsconfig.json                 # TypeScript configuration
└── README.md                     # This file
```

### Building

```bash
npm run compile
```

### Watching for Changes

```bash
npm run watch
```

### Packaging

See [PACKAGING.md](./PACKAGING.md) for detailed packaging instructions.

```bash
npm run package
```

### Testing

1. Press F5 to launch Extension Development Host
2. In the new window, open Command Palette
3. Run "SFDMU CPQ: Open Migration Panel"
4. Test all features with sample orgs

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT

## Acknowledgments

- Migration phase structure based on Salto CPQ migration best practices
- Built on SFDMU (Salesforce Data Move Utility)
- Uses Salesforce CLI for org management
