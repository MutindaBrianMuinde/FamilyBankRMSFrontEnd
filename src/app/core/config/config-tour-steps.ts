// core/config/config-tour-steps.ts
import { TourStep } from "../models/tour-step";

export const CONFIG_TOUR_STEPS: TourStep[] = [
  // ========== SYSTEM CONFIGURATIONS ==========
  {
    selector: '[data-module-name="ConfigurationsModule"]', // Matches the top-level menu
    title: 'System Configurations',
    content: 'Start here to configure system-wide settings like subsidiary, currency, and more.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule', // Expands the top-level menu
  },

  // Primary (nested under ConfigurationsModule)
  {
    selector: '[data-module-name="ConfigurationsModule"] [data-module-name="Primary"]',
    title: 'Primary Configurations',
    content: 'Access subsidiary, currency, module types, GL maintenance, and file configurations here.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
    expandLevel2: 'Primary', // Expands the "Primary" submenu
  },

  // Subsidiary (nested under Primary)
  {
    selector: '[data-module-name="subsidiary"]',
    title: 'Subsidiary',
    content: 'Manage subsidiary configurations for reconciliation.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
    expandLevel2: 'Primary',
  },

  // Currency (nested under Primary)
  {
    selector: '[data-module-name="currency"]',
    title: 'Currency',
    content: 'Configure currencies used across the system.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
    expandLevel2: 'Primary',
  },

  // Module Types (nested under Primary)
  {
    selector: '[data-module-name="module-types"]',
    title: 'Module Types',
    content: 'Define and manage module types for reconciliation.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
    expandLevel2: 'Primary',
  },

  // GL Maintenance (nested under Primary)
  {
    selector: '[data-module-name="gl-maintenance"]',
    title: 'GL Maintenance',
    content: 'Maintain General Ledger (GL) configurations.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
    expandLevel2: 'Primary',
  },

  // File Configurations (nested under Primary)
  {
    selector: '[data-module-name="file-configs"]',
    title: 'File Configurations',
    content: 'Configure file settings for reconciliation processes.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
    expandLevel2: 'Primary',
  },

  // File Source (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="src-location-management"]',
    title: 'File Source',
    content: 'Define where reconciliation files are pulled from.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // Matching Configurations (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="matching-configurations-management"]',
    title: 'Matching Configurations',
    content: 'Set the rules used to match transactions across sources.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // Manual Balances (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="manual-balances"]',
    title: 'Manual Balances',
    content: 'Manually adjust balances outside the automated matching flow.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // Status Classifications (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="recon-status-management"]',
    title: 'Status Classifications',
    content: 'Configure how matched/unmatched records get categorized.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // Global File Reader (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="gfr-management"]',
    title: 'Global File Reader',
    content: 'Read and process global files for reconciliation.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // File Upload Scheduler (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="file-scheduler"]',
    title: 'File Upload Scheduler',
    content: 'Schedule automated file uploads for reconciliation.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // Upload File Configurations (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="httum-configuration"]',
    title: 'Upload File Configurations',
    content: 'Configure settings for file uploads.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // Summary Configurations (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="summary"]',
    title: 'Summary Configurations',
    content: 'Set up summary-level configurations for reporting.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // Branches (top-level under ConfigurationsModule)
  {
    selector: '[data-module-name="branch-maintenance"]',
    title: 'Branches',
    content: 'Manage branches for reconciliation and float configurations.',
    placement: 'right',
    expandLevel1: 'ConfigurationsModule',
  },

  // ========== RECONCILIATION ==========
  {
    selector: '[data-module-name="exceptions-onboarding"]',
    title: 'Exceptions Onboarding',
    content: 'Onboard and manage exceptions in reconciliation.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="engine-context"]',
    title: 'Engine Context',
    content: 'Configure the reconciliation engine context.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="manual-matching"]',
    title: 'Manual Matching',
    content: 'Manually match transactions that require intervention.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="recon-management"]',
    title: 'Recon Management',
    content: 'Manage reconciliation processes and workflows.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="upload-file-records"]',
    title: 'Upload File Records',
    content: 'View and manage uploaded file records.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="rollback"]',
    title: 'Rollback',
    content: 'Roll back reconciliation changes if needed.',
    placement: 'right',
  },

  // ========== SETTLEMENT ==========
  {
    selector: '[data-module-name="settlement-entities"]',
    title: 'Settlement Entities',
    content: 'Configure entities for settlement processes.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="settlement"]',
    title: 'Settlement',
    content: 'Manage settlement transactions and workflows.',
    placement: 'right',
  },

  // ========== USERS, AUDITS & HEALTH ==========
  {
    selector: '[data-module-name="policies"]',
    title: 'Policies',
    content: 'Define and manage system policies.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="roles"]',
    title: 'Roles',
    content: 'Manage user roles and permissions.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="user-management"]',
    title: 'User Management',
    content: 'Add, edit, or remove users in the system.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="audit-trail"]',
    title: 'Audit Trail',
    content: 'Track all system changes and user actions.',
    placement: 'right',
  },
  {
    selector: '[data-module-name="system-health"]',
    title: 'System Health',
    content: 'Monitor the health and performance of the system.',
    placement: 'right',
  },
];