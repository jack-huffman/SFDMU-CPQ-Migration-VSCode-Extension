export type DMLOperation = 'Insert' | 'Update' | 'Upsert' | 'Delete' | 'DeleteHierarchy' | 'DeleteSource';

export interface OrgConfig {
  alias?: string;
  username: string;
  instanceUrl: string;
  accessToken?: string;
}

export interface PhaseConfig {
  phaseNumber: number;
  objects: string[];
  description: string;
  comment: string;
}

export interface ObjectFilter {
  objectName: string;
  whereClause: string;
}

export interface MigrationConfig {
  selectedPhases: number[];
  completedPhases?: number[];
  includeProduct2: boolean;
  sourceOrg: OrgConfig;
  targetOrg: OrgConfig;
  operation: DMLOperation;
  modifiedSince?: string;
  customFilters?: ObjectFilter[];
  excludedObjects?: string[];
  outputDir: string;
  configName?: string;
}

// Default excluded objects for configuration-only migrations
export const DEFAULT_EXCLUDED_OBJECTS = [
  'Account',
  'Order',
  'OrderItem',
  'Opportunity',
  'Quote',
  'SBQQ__Quote__c',
  'SBQQ__QuoteLine__c',
  'Contract',
  'SBQQ__Subscription__c',
  'Asset'
];

export interface OrgInfo {
  alias: string;
  username: string;
  instanceUrl: string;
  accessToken?: string;
}

export interface SFDMUResult {
  success: boolean;
  recordsProcessed?: number;
  errors?: string[];
  output: string;
}

export interface PhaseObjectInfo {
  objectName: string;
  externalId: string;
  phaseNumber: number;
}

