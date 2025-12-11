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
  outputDir: string;
  configName?: string;
}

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

