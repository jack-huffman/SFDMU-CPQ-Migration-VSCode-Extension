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
exports.getPhaseDefinitions = getPhaseDefinitions;
exports.generatePhaseFiles = generatePhaseFiles;
exports.getPhaseDescription = getPhaseDescription;
exports.getPhaseComment = getPhaseComment;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
// Phase definitions - Based on Salto CPQ migration best practices
// Structure follows expert-recommended order for CPQ configuration migration
const PHASE_DEFINITIONS = [
    {
        phaseNumber: 1,
        objects: ['PriceBook2', 'SBQQ__ProductFeature__c', 'SBQQ__ProductOption__c', 'SBQQ__ConfigurationAttribute__c', 'SBQQ__Dimension__c', 'SBQQ__Cost__c', 'SBQQ__DiscountCategory__c', 'SBQQ__SolutionGroup__c', 'SBQQ__Theme__c', 'SBQQ__CustomScript__c', 'SBQQ__LookupData__c', 'SBQQ__DiscountSchedule__C'],
        description: 'Phase 1: Pricebook & Product Configuration - Foundation objects including Pricebook, Product Features, Product Options, Configuration Attributes, Price Dimensions, and Costs',
        comment: 'Based on Salto CPQ migration best practices. Includes Pricebook and all product-related configuration objects. Product2 records are NOT migrated - they must already exist in the target org. ProductCode must be marked as an External ID field. Standard Price Book is excluded (IsStandard = false).'
    },
    {
        phaseNumber: 2,
        objects: ['SBQQ__ProductRule__c', 'SBQQ__ErrorCondition__c', 'SBQQ__LookupQuery__c', 'SBQQ__ProductAction__c'],
        description: 'Phase 2: Product Rules - Product rules with their child objects (Error Conditions, Lookup Queries, Product Actions)',
        comment: 'Product Rule is migrated first, followed by its child objects. ErrorCondition, LookupQuery (for Product Rule), and ProductAction have Master-Detail relationships to ProductRule.'
    },
    {
        phaseNumber: 3,
        objects: ['SBQQ__ConfigurationRule__c', 'SBQQ__PriceRule__c', 'SBQQ__PriceCondition__c', 'SBQQ__PriceAction__c', 'SBQQ__LookupQuery__c'],
        description: 'Phase 3: Configuration Rules & Price Rules - Configuration rules and price rules with their conditions and actions',
        comment: 'Configuration Rule and Price Rule are migrated, followed by Price Conditions, Price Actions, and LookupQueries which have Master-Detail relationships to PriceRule. Note: LookupQuery also appears in Phase 2 for Product Rules - the queries will filter based on the rule type.'
    },
    {
        phaseNumber: 4,
        objects: ['SBQQ__TemplateContent__c', 'SBQQ__QuoteTemplate__c'],
        description: 'Phase 4: Template Contents & Quote Templates - Template content and quote template structure',
        comment: 'Template Content is migrated before Quote Templates as templates may reference template content.'
    },
    {
        phaseNumber: 5,
        objects: ['SBQQ__LineColumn__c', 'SBQQ__TemplateSection__c'],
        description: 'Phase 5: Line Columns & Template Sections - Line columns and template sections',
        comment: 'Line Columns and Template Sections are migrated after Quote Templates. Template Section has Master-Detail to Quote Template.'
    },
    {
        phaseNumber: 6,
        objects: ['SBQQ__OptionConstraint__c', 'SBQQ__UpgradeSource__c', 'SBQQ__SummaryVariable__c'],
        description: 'Phase 6: Additional Product Configuration - Option constraints, upgrade sources, and summary variables',
        comment: 'These objects support product configuration but are migrated after core product and rule objects. Summary Variables are used by Product Rules and Price Rules.'
    },
    {
        phaseNumber: 7,
        objects: ['SBQQ__DiscountTier__c', 'SBQQ__BlockPrice__c'],
        description: 'Phase 7: Discounts & Block Pricing - Discount tiers and block prices',
        comment: 'Discount Tier has Master-Detail to Discount Schedule (Phase 1). Block Price depends on Price Book and Product.'
    },
    {
        phaseNumber: 8,
        objects: ['SBQQ__QuoteProcess__c', 'SBQQ__ProcessInput__c', 'SBQQ__ProcessInputCondition__c'],
        description: 'Phase 8: Quote Process Configuration - Quote process and related input objects',
        comment: 'Process Input has Master-Detail to Quote Process. Process Input Condition has Master-Detail to Process Input.'
    },
    {
        phaseNumber: 9,
        objects: ['SBQQ__CustomAction__c', 'SBQQ__CustomActionCondition__c', 'SBQQ__SearchFilter__c'],
        description: 'Phase 9: Custom Actions & Filters - Custom actions and their related objects',
        comment: 'Custom Action Condition has Master-Detail to Custom Action.'
    },
    {
        phaseNumber: 10,
        objects: ['SBQQ__ImportFormat__c', 'SBQQ__ImportColumn__c'],
        description: 'Phase 10: Import/Export Configuration - Import format and column definitions',
        comment: 'Import Column has Master-Detail to Import Format.'
    },
    {
        phaseNumber: 11,
        objects: ['SBQQ__Localization__c'],
        description: 'Phase 11: Localization - Translations and localized content (Final Phase)',
        comment: 'This object references many other CPQ objects. Must be migrated last after all referenced objects exist.'
    }
];
// External ID mapping - Updated to match Salto CPQ migration structure
function getPhaseAndExternalId(objectName, includeProduct2) {
    // Phase 1: Pricebook & Product Configuration
    if (['PriceBook2', 'SBQQ__DiscountCategory__c', 'SBQQ__SolutionGroup__c', 'SBQQ__Theme__c', 'SBQQ__CustomScript__c', 'SBQQ__LookupData__c', 'SBQQ__DiscountSchedule__C', 'SBQQ__ProductFeature__c', 'SBQQ__ProductOption__c', 'SBQQ__ConfigurationAttribute__c', 'SBQQ__Dimension__c', 'SBQQ__Cost__c'].includes(objectName)) {
        if (objectName === 'PriceBook2' || objectName === 'SBQQ__DiscountCategory__c' || objectName === 'SBQQ__SolutionGroup__c' || objectName === 'SBQQ__Theme__c' || objectName === 'SBQQ__CustomScript__c' || objectName === 'SBQQ__LookupData__c' || objectName === 'SBQQ__DiscountSchedule__C') {
            return { phaseNumber: 1, externalId: 'Name' };
        }
        switch (objectName) {
            case 'SBQQ__ProductFeature__c':
                return { phaseNumber: 1, externalId: 'Name' };
            case 'SBQQ__ProductOption__c':
                return { phaseNumber: 1, externalId: 'SBQQ__ProductCode__c' };
            case 'SBQQ__ConfigurationAttribute__c':
                return { phaseNumber: 1, externalId: 'SBQQ__Feature__r.Name' };
            case 'SBQQ__Dimension__c':
                return { phaseNumber: 1, externalId: 'SBQQ__PriceBook__r.Name;SBQQ__Product__r.ProductCode;SBQQ__Type__c' };
            case 'SBQQ__Cost__c':
                return { phaseNumber: 1, externalId: 'SBQQ__Product__r.ProductCode' };
        }
    }
    // Product2 - only if includeProduct2 is true
    if (objectName === 'Product2') {
        if (includeProduct2) {
            return { phaseNumber: 1, externalId: 'ProductCode' }; // Product2 would be in Phase 1 if included
        }
        return null; // Product2 excluded
    }
    // Phase 2: Product Rules
    if (['SBQQ__ProductRule__c', 'SBQQ__ErrorCondition__c', 'SBQQ__LookupQuery__c', 'SBQQ__ProductAction__c'].includes(objectName)) {
        const phaseNum = 2;
        switch (objectName) {
            case 'SBQQ__ProductRule__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
            case 'SBQQ__ErrorCondition__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Rule__r.Name' };
            case 'SBQQ__LookupQuery__c':
                // LookupQuery can be for Product Rule or Price Rule
                // In Phase 2, it's for Product Rule (Price Rule LookupQueries are in Phase 3)
                // Note: This assumes LookupQuery has a way to distinguish - may need adjustment
                return { phaseNumber: phaseNum, externalId: 'Name' };
            case 'SBQQ__ProductAction__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Rule__r.Name;SBQQ__Product__r.ProductCode' };
        }
    }
    // Phase 3: Configuration Rules & Price Rules
    if (['SBQQ__ConfigurationRule__c', 'SBQQ__PriceRule__c', 'SBQQ__PriceCondition__c', 'SBQQ__PriceAction__c', 'SBQQ__LookupQuery__c'].includes(objectName)) {
        const phaseNum = 3;
        switch (objectName) {
            case 'SBQQ__ConfigurationRule__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__ProductFeature__r.Name;SBQQ__ProductRule__r.Name' };
            case 'SBQQ__PriceRule__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
            case 'SBQQ__PriceCondition__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Rule__r.Name;SBQQ__Index__c' };
            case 'SBQQ__PriceAction__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Rule__r.Name' };
            case 'SBQQ__LookupQuery__c':
                // LookupQuery for Price Rules - uses PriceRule relationship
                // Note: LookupQuery also appears in Phase 2 for Product Rules
                // The query generation will need to filter based on which rule type it belongs to
                return { phaseNumber: phaseNum, externalId: 'SBQQ__PriceRule2__r.Name;SBQQ__Type__c' };
        }
    }
    // Phase 4: Template Contents & Quote Templates
    if (['SBQQ__TemplateContent__c', 'SBQQ__QuoteTemplate__c'].includes(objectName)) {
        const phaseNum = 4;
        switch (objectName) {
            case 'SBQQ__TemplateContent__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
            case 'SBQQ__QuoteTemplate__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
        }
    }
    // Phase 5: Line Columns & Template Sections
    if (['SBQQ__LineColumn__c', 'SBQQ__TemplateSection__c'].includes(objectName)) {
        const phaseNum = 5;
        switch (objectName) {
            case 'SBQQ__LineColumn__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Template__r.Name;SBQQ__Section__r.Name' };
            case 'SBQQ__TemplateSection__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Template__r.Name;SBQQ__Content__r.Name' };
        }
    }
    // Phase 6: Additional Product Configuration
    if (['SBQQ__OptionConstraint__c', 'SBQQ__UpgradeSource__c', 'SBQQ__SummaryVariable__c'].includes(objectName)) {
        const phaseNum = 6;
        switch (objectName) {
            case 'SBQQ__OptionConstraint__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__ConstrainedOption__r.SBQQ__ProductCode__c;SBQQ__ConfiguredSKU__r.ProductCode' };
            case 'SBQQ__UpgradeSource__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__SourceProduct__r.ProductCode;SBQQ__UpgradeProduct__r.ProductCode' };
            case 'SBQQ__SummaryVariable__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
        }
    }
    // Phase 7: Discounts & Block Pricing
    if (['SBQQ__DiscountTier__c', 'SBQQ__BlockPrice__c'].includes(objectName)) {
        const phaseNum = 7;
        switch (objectName) {
            case 'SBQQ__DiscountTier__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Schedule__r.Name;SBQQ__Number__c' };
            case 'SBQQ__BlockPrice__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__PriceBook2__r.Name;SBQQ__Product__r.ProductCode;SBQQ__LowerBound__c' };
        }
    }
    // Phase 8: Quote Process Configuration
    if (['SBQQ__QuoteProcess__c', 'SBQQ__ProcessInput__c', 'SBQQ__ProcessInputCondition__c'].includes(objectName)) {
        const phaseNum = 8;
        switch (objectName) {
            case 'SBQQ__QuoteProcess__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
            case 'SBQQ__ProcessInput__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__QuoteProcess__r.Name;SBQQ__ProcessInputCondition__r.Name' };
            case 'SBQQ__ProcessInputCondition__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__ProcessInput__r.Name;SBQQ__MasterProcessInput__r.Name' };
        }
    }
    // Phase 9: Custom Actions & Filters
    if (['SBQQ__CustomAction__c', 'SBQQ__CustomActionCondition__c', 'SBQQ__SearchFilter__c'].includes(objectName)) {
        const phaseNum = 9;
        switch (objectName) {
            case 'SBQQ__CustomAction__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
            case 'SBQQ__CustomActionCondition__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__CustomAction__r.Name;SBQQ__Field__c' };
            case 'SBQQ__SearchFilter__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__Action__r.Name' };
        }
    }
    // Phase 10: Import/Export Configuration
    if (['SBQQ__ImportFormat__c', 'SBQQ__ImportColumn__c'].includes(objectName)) {
        const phaseNum = 10;
        switch (objectName) {
            case 'SBQQ__ImportFormat__c':
                return { phaseNumber: phaseNum, externalId: 'Name' };
            case 'SBQQ__ImportColumn__c':
                return { phaseNumber: phaseNum, externalId: 'SBQQ__ImportFormat__r.Name;SBQQ__ColumnIndex__c' };
        }
    }
    // Phase 11: Localization
    // Note: Phase 11 is always phase 11, regardless of includeProduct2
    // Product2 is inserted into Phase 1, not creating a new phase
    if (objectName === 'SBQQ__Localization__c') {
        return { phaseNumber: 11, externalId: 'Name' };
    }
    return null;
}
// Extract relationship fields from composite external ID
// For SOQL, we need to include the relationship traversal paths
// Example: SBQQ__Product__r.ProductCode -> we need SBQQ__Product__r.ProductCode in SELECT
// Also need to include the base lookup field (SBQQ__Product__c) for the relationship to work
// IMPORTANT: Base lookup fields must be included BEFORE relationship traversal fields
function extractRelationshipFields(externalId) {
    const fields = [];
    const parts = externalId.split(';');
    const baseLookupFields = new Set(); // Track base lookup fields to avoid duplicates
    const relationshipFields = []; // Track relationship traversal fields separately
    for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed.includes('__r.')) {
            // This is a relationship field path (e.g., SBQQ__Product__r.ProductCode)
            // Include the full path in the SELECT clause
            relationshipFields.push(trimmed);
            // Extract the base lookup field name (e.g., SBQQ__Product__r -> SBQQ__Product__c)
            const relationshipMatch = trimmed.match(/^([A-Za-z0-9_]+)__r\./);
            if (relationshipMatch) {
                const relationshipName = relationshipMatch[1];
                const lookupField = `${relationshipName}__c`;
                baseLookupFields.add(lookupField);
            }
        }
    }
    // Add base lookup fields FIRST to ensure relationships are accessible
    for (const lookupField of baseLookupFields) {
        if (!fields.includes(lookupField)) {
            fields.push(lookupField);
        }
    }
    // Then add relationship traversal fields
    for (const relField of relationshipFields) {
        if (!fields.includes(relField)) {
            fields.push(relField);
        }
    }
    return fields;
}
// Generate SOQL query with filters
function generateSOQLQuery(objectName, externalId, modifiedSince, customFilters, includeProduct2 = false, phaseNumber) {
    // For configuration-only migrations, we need to exclude transactional lookup fields
    // to prevent SFDMU from auto-including parent objects like Account, Order, Quote, etc.
    // List of transactional lookup fields to exclude from SELECT all
    const transactionalLookupFields = {
        'SBQQ__DiscountSchedule__C': [
            'SBQQ__Account__c', // Account lookup - transactional
            'SBQQ__Order__c', // Order lookup - transactional
            'SBQQ__OrderProduct__c', // OrderItem lookup - transactional
            'SBQQ__Quote__c', // Quote lookup - transactional
            'SBQQ__QuoteLine__c', // QuoteLine lookup - transactional
            'SBQQ__Product__c' // Product2 lookup - transactional (unless explicitly included)
        ]
    };
    // Extract relationship fields needed for composite external IDs FIRST
    // This ensures base lookup fields are available before relationship traversal
    const relFields = extractRelationshipFields(externalId);
    let query = 'SELECT all';
    // Add relationship fields after SELECT all
    // Note: SELECT all includes all fields on the object, but relationship traversal fields
    // (like SBQQ__Product__r.ProductCode) must be explicitly included
    if (relFields.length > 0) {
        query += ', ' + relFields.join(', ');
    }
    // For objects with transactional lookups, we need to explicitly exclude them
    // Since "SELECT all" includes all fields, we'll need to use a different approach
    // We'll add WHERE conditions to filter out records that reference transactional objects
    const excludeTransactionalLookups = transactionalLookupFields[objectName];
    query += ` FROM ${objectName}`;
    // Build WHERE clause
    const conditions = [];
    // Special handling for LookupQuery - filter based on phase/rule type
    // Phase 2: Product Rule LookupQueries (SBQQ__ProductRule__c != null)
    // Phase 3: Price Rule LookupQueries (SBQQ__PriceRule__c != null or SBQQ__PriceRule2__c != null)
    if (objectName === 'SBQQ__LookupQuery__c' && phaseNumber !== undefined) {
        if (phaseNumber === 2) {
            conditions.push('SBQQ__ProductRule__c != null');
        }
        else if (phaseNumber === 3) {
            // Try both possible field names for Price Rule lookup
            conditions.push('(SBQQ__PriceRule__c != null OR SBQQ__PriceRule2__c != null)');
        }
    }
    // Object-specific filters
    if (objectName === 'PriceBook2') {
        conditions.push('IsStandard = false');
    }
    // For SBQQ__DiscountSchedule__C, exclude records that reference transactional objects
    // This prevents SFDMU from auto-including Account, Order, OrderItem, Quote, QuoteLine, Product2
    if (objectName === 'SBQQ__DiscountSchedule__C' && excludeTransactionalLookups) {
        // Exclude records that have values in transactional lookup fields
        // This ensures we only migrate configuration records, not transactional ones
        for (const field of excludeTransactionalLookups) {
            // Only exclude Product2 lookup if includeProduct2 is false
            if (field === 'SBQQ__Product__c' && includeProduct2) {
                // Allow Product2 references if Product2 is being migrated
                continue;
            }
            // Exclude all other transactional lookups (Account, Order, OrderItem, Quote, QuoteLine)
            // and Product2 if includeProduct2 is false
            conditions.push(`${field} = null`);
        }
    }
    // Explicitly exclude transactional objects that should never be migrated in configuration-only migrations
    // These are standard Salesforce objects that are transactional, not configuration
    const excludedObjects = ['Product2', 'Order', 'OrderItem', 'Account', 'Opportunity', 'Quote', 'SBQQ__Quote__c', 'SBQQ__QuoteLine__c', 'Contract', 'SBQQ__Subscription__c', 'Asset'];
    if (excludedObjects.includes(objectName)) {
        // This should never happen if phase definitions are correct, but add a filter just in case
        conditions.push('Id = null'); // This will return no records
    }
    // LastModifiedDate filter
    if (modifiedSince) {
        const datetimeValue = `${modifiedSince}T00:00:00.000Z`;
        conditions.push(`LastModifiedDate >= ${datetimeValue}`);
    }
    // Custom filters for this object
    if (customFilters) {
        const objectFilter = customFilters.find(f => f.objectName === objectName);
        if (objectFilter && objectFilter.whereClause) {
            // Parse the where clause and add conditions
            // For now, assume it's a simple condition or multiple conditions separated by AND
            const filterConditions = objectFilter.whereClause.split(/\s+AND\s+/i).map(c => c.trim());
            conditions.push(...filterConditions);
        }
    }
    // Add WHERE clause if we have conditions
    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
    }
    return query;
}
// Get list of fields to exclude for an object
// Excluding transactional lookup fields prevents SFDMU from auto-including parent objects
function getExcludedFields(objectName, includeProduct2) {
    const excludedFields = [];
    // Define transactional lookup fields to exclude for each object
    const transactionalLookupFields = {
        'SBQQ__DiscountSchedule__C': [
            'SBQQ__Account__c', // Account lookup - transactional
            'SBQQ__Order__c', // Order lookup - transactional
            'SBQQ__OrderProduct__c', // OrderItem lookup - transactional
            'SBQQ__Quote__c', // Quote lookup - transactional
            'SBQQ__QuoteLine__c', // QuoteLine lookup - transactional
            // Product2 lookup - only exclude if Product2 is not being migrated
            ...(includeProduct2 ? [] : ['SBQQ__Product__c'])
        ]
    };
    const fieldsToExclude = transactionalLookupFields[objectName];
    if (fieldsToExclude) {
        excludedFields.push(...fieldsToExclude);
    }
    return excludedFields;
}
// Get all phase definitions
function getPhaseDefinitions(includeProduct2) {
    const phases = [...PHASE_DEFINITIONS];
    if (includeProduct2) {
        // Insert Product2 into Phase 1 (per Salto document structure)
        phases[0].objects = ['Product2', ...phases[0].objects];
        phases[0].description = 'Phase 1: Pricebook & Product Configuration - Foundation objects including Pricebook, Products, Product Features, Product Options, Configuration Attributes, Price Dimensions, and Costs';
        phases[0].comment = 'Based on Salto CPQ migration best practices. Includes Pricebook and all product-related configuration objects. Product2 references DiscountSchedule (also in Phase 1).';
    }
    return phases;
}
// Generate phase files
async function generatePhaseFiles(config) {
    const outputDir = path.resolve(config.outputDir);
    await fs.ensureDir(outputDir);
    const phases = getPhaseDefinitions(config.includeProduct2);
    const selectedPhases = phases.filter(p => config.selectedPhases.includes(p.phaseNumber));
    // Group objects by phase
    const phaseObjects = new Map();
    for (const phase of selectedPhases) {
        const objects = [];
        // List of objects that should NEVER be included in configuration-only migrations
        const excludedTransactionalObjects = ['Product2', 'Order', 'OrderItem', 'Account', 'Opportunity', 'Quote', 'SBQQ__Quote__c', 'SBQQ__QuoteLine__c', 'Contract', 'SBQQ__Subscription__c', 'Asset'];
        for (const objectName of phase.objects) {
            // Skip excluded transactional objects (unless Product2 is explicitly included)
            if (excludedTransactionalObjects.includes(objectName)) {
                if (objectName === 'Product2' && config.includeProduct2) {
                    // Product2 is allowed only if explicitly included
                }
                else {
                    // Skip this object - it should not be in configuration-only migrations
                    continue;
                }
            }
            const phaseInfo = getPhaseAndExternalId(objectName, config.includeProduct2);
            if (phaseInfo && phaseInfo.phaseNumber === phase.phaseNumber) {
                objects.push({
                    objectName,
                    externalId: phaseInfo.externalId,
                    phaseNumber: phaseInfo.phaseNumber
                });
            }
        }
        if (objects.length > 0) {
            phaseObjects.set(phase.phaseNumber, objects);
        }
    }
    // Generate JSON files for each phase
    for (const [phaseNum, objects] of phaseObjects) {
        const phaseDir = path.join(outputDir, `Phase ${phaseNum}`);
        await fs.ensureDir(phaseDir);
        // Define transactional objects to exclude at root level
        // This prevents SFDMU from auto-including them even if referenced via lookup fields
        const excludedObjects = ['Account', 'Order', 'OrderItem', 'Opportunity', 'Quote', 'SBQQ__Quote__c', 'SBQQ__QuoteLine__c', 'Contract', 'SBQQ__Subscription__c', 'Asset'];
        // Only exclude Product2 if it's not being migrated
        if (!config.includeProduct2) {
            excludedObjects.push('Product2');
        }
        const exportJson = {
            objects: [],
            excludedObjects: excludedObjects
        };
        // Add ScriptOrg objects if provided
        if (config.sourceOrg.username && config.sourceOrg.instanceUrl) {
            exportJson.sourceOrg = {
                username: config.sourceOrg.username,
                instanceUrl: config.sourceOrg.instanceUrl
            };
            if (config.sourceOrg.accessToken) {
                exportJson.sourceOrg.accessToken = config.sourceOrg.accessToken;
            }
        }
        if (config.targetOrg.username && config.targetOrg.instanceUrl) {
            exportJson.targetOrg = {
                username: config.targetOrg.username,
                instanceUrl: config.targetOrg.instanceUrl
            };
            if (config.targetOrg.accessToken) {
                exportJson.targetOrg.accessToken = config.targetOrg.accessToken;
            }
        }
        // Add objects
        for (const obj of objects) {
            const soqlQuery = generateSOQLQuery(obj.objectName, obj.externalId, config.modifiedSince, config.customFilters, config.includeProduct2, phaseNum);
            const scriptObject = {
                query: soqlQuery,
                operation: config.operation,
                externalId: obj.externalId
            };
            // Exclude transactional lookup fields to prevent SFDMU from auto-including parent objects
            const excludedFields = getExcludedFields(obj.objectName, config.includeProduct2);
            if (excludedFields.length > 0) {
                scriptObject.excludedFields = excludedFields;
            }
            exportJson.objects.push(scriptObject);
        }
        // Write export.json
        const exportPath = path.join(phaseDir, 'export.json');
        await fs.writeJson(exportPath, exportJson, { spaces: 2 });
    }
}
// Get phase description
function getPhaseDescription(phaseNumber, includeProduct2) {
    const phases = getPhaseDefinitions(includeProduct2);
    const phase = phases.find(p => p.phaseNumber === phaseNumber);
    return phase ? phase.description : '';
}
// Get phase comment
function getPhaseComment(phaseNumber, includeProduct2) {
    const phases = getPhaseDefinitions(includeProduct2);
    const phase = phases.find(p => p.phaseNumber === phaseNumber);
    return phase ? phase.comment : '';
}
//# sourceMappingURL=phaseGenerator.js.map