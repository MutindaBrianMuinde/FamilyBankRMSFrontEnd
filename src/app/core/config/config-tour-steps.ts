// core/config/config-tour-steps.ts
import { TourStep } from "../models/tour-step";

export const CONFIG_TOUR_STEPS: TourStep[] = [
  // ===== ADMIN: Primary =====
  { selector: '[data-tour-target="ConfigurationsModule"]', title: 'Primary Configurations', content: 'Subsidiary, currency, module types, GL maintenance, and file configs all live under this menu.', placement: 'right' },
  { selector: '[data-tour-target="subsidiary"]', title: 'Subsidiary', content: 'Manage subsidiary configurations.', placement: 'right', expandLevel1: 'ConfigurationsModule' },
  { selector: '[data-tour-target="currency"]', title: 'Currency', content: 'Configure currencies used across the system.', placement: 'right', expandLevel1: 'ConfigurationsModule' },
  { selector: '[data-tour-target="module-types"]', title: 'Module Types', content: 'Define and manage module types.', placement: 'right', expandLevel1: 'ConfigurationsModule' },
  { selector: '[data-tour-target="gl-maintenance"]', title: 'GL Maintenance', content: 'Maintain General Ledger configurations.', placement: 'right', expandLevel1: 'ConfigurationsModule' },
  { selector: '[data-tour-target="file-configs"]', title: 'File Configurations', content: 'Configure file settings for reconciliation.', placement: 'right', expandLevel1: 'ConfigurationsModule' },

  // ===== ADMIN: top-level items =====
  { selector: '[data-tour-target="src-location-management"]', title: 'File Source', content: 'Define where reconciliation files are pulled from.', placement: 'right' },
  { selector: '[data-tour-target="matching-configurations-management"]', title: 'Matching Configurations', content: 'Set the rules used to match transactions.', placement: 'right' },
  { selector: '[data-tour-target="manual-balances"]', title: 'Manual Balances', content: 'Manually adjust balances outside automated matching.', placement: 'right' },
  { selector: '[data-tour-target="recon-status-management"]', title: 'Status Classifications', content: 'Configure how matched/unmatched records get categorized.', placement: 'right' },
  { selector: '[data-tour-target="global-file-reader-management"]', title: 'Global File Reader', content: 'Read and process global files.', placement: 'right' }, // requires the rename above
  { selector: '[data-tour-target="file-scheduler"]', title: 'File Upload Scheduler', content: 'Schedule automated file uploads.', placement: 'right' },
  { selector: '[data-tour-target="httum-configuration"]', title: 'Upload File Configurations', content: 'Configure settings for file uploads.', placement: 'right' },
  { selector: '[data-tour-target="summary"]', title: 'Summary Configurations', content: 'Set up summary-level reporting configs.', placement: 'right' },

  // ===== ADMIN: Branches =====
  { selector: '[data-tour-target="branch-maintenance"]', title: 'Branches', content: 'Manage branches for reconciliation and float configurations.', placement: 'right' },
  { selector: '[data-tour-target="recon-branches"]', title: 'Recon Branches', content: 'Manage reconciliation branch records.', placement: 'right', expandLevel1: 'branch-maintenance' }, // requires the rename above
  { selector: '[data-tour-target="float-branches"]', title: 'Float Branches', content: 'Manage float branch configurations.', placement: 'right', expandLevel1: 'branch-maintenance' }, // requires the rename above

  // ===== RECONCILIATION =====
  { selector: '[data-tour-target="exceptions"]', title: 'Exceptions Onboarding', content: 'Onboard and manage reconciliation exceptions.', placement: 'right' },
  { selector: '[data-tour-target="engine-context"]', title: 'Engine Context', content: 'Configure the reconciliation engine context.', placement: 'right' },
  { selector: '[data-tour-target="reconciliation"]', title: 'Reconciliation', content: 'Run and monitor the reconciliation process.', placement: 'right' },
  { selector: '[data-tour-target="manual-reconciliation"]', title: 'Manual Matching', content: 'Manually match transactions needing intervention.', placement: 'right' },
  { selector: '[data-tour-target="reconciliation-management"]', title: 'Recon Management', content: 'Manage reconciliation records.', placement: 'right' },
  { selector: '[data-tour-target="httum-records"]', title: 'Upload File Records', content: 'View and manage uploaded file records.', placement: 'right' },
  { selector: '[data-tour-target="rollback"]', title: 'Rollback', content: 'Roll back reconciliation changes if needed.', placement: 'right' },

  // ===== SETTLEMENTS =====
  { selector: '[data-tour-target="SettlementConfigurationsModule"]', title: 'Settlement Configurations', content: 'GL configs, rate configs, and rate maintenance for settlements.', placement: 'right' }, // requires the rename above
  { selector: '[data-tour-target="glconfigs"]', title: 'GL Configurations', content: 'Configure settlement GL entries.', placement: 'right', expandLevel1: 'SettlementConfigurationsModule' },
  { selector: '[data-tour-target="settlement-rate-configs"]', title: 'Rates Configurations', content: 'Configure settlement rates.', placement: 'right', expandLevel1: 'SettlementConfigurationsModule' }, // requires the rename above
  { selector: '[data-tour-target="tarriffs"]', title: 'Rate Maintenance', content: 'Maintain tariff rates for settlement.', placement: 'right', expandLevel1: 'SettlementConfigurationsModule' },
  { selector: '[data-tour-target="branches"]', title: 'Settlement Entities', content: 'Configure branches and participants for settlement.', placement: 'right' },
  { selector: '[data-tour-target="settlement-branches"]', title: 'Branches', content: 'Manage settlement branches.', placement: 'right', expandLevel1: 'branches' }, // requires the rename above
  { selector: '[data-tour-target="participant-configs"]', title: 'Participants', content: 'Manage settlement participants.', placement: 'right', expandLevel1: 'branches' },
  { selector: '[data-tour-target="Settlements"]', title: 'Settlement', content: 'Manage settlement transactions and workflows.', placement: 'right' },

  // ===== USERS, AUDITS & HEALTH =====
  { selector: '[data-tour-target="AccessPolicyModule"]', title: 'Policies', content: 'Define and manage system policies.', placement: 'right' },
  { selector: '[data-tour-target="RolesModule"]', title: 'Roles', content: 'Manage user roles and permissions.', placement: 'right' },
  { selector: '[data-tour-target="user-accounts"]', title: 'User Management', content: 'Add, edit, or remove users.', placement: 'right' },
  { selector: '[data-tour-target="audit-trail"]', title: 'Audit Trail', content: 'Track all system changes and user actions.', placement: 'right' },
  { selector: '[data-tour-target="system-health"]', title: 'System Health', content: 'Monitor system health and performance.', placement: 'right' },
];