// core/config/config-tour-steps.ts
import { TourStep } from "../models/tour-step";

export const CONFIG_TOUR_STEPS: TourStep[] = [
  // ========== SYSTEM CONFIGURATIONS ==========
  {
    selector: '[data-tour-target="ConfigurationsModule"]',
    title: 'Primary Configurations',
    content: 'Start here — subsidiary, currency, module types, GL maintenance, and file configs all live under this menu.',
    placement: 'right-start', // Adjusted to avoid overlap with sidebar
  },
  {
    selector: '[data-tour-target="src-location-management"]',
    title: 'File Source',
    content: 'Define where reconciliation files are pulled from.',
    placement: 'right-end', // Adjusted to avoid overlap
  },
  {
    selector: '[data-tour-target="matching-configurations-management"]',
    title: 'Matching Configurations',
    content: 'Set the rules used to match transactions across sources.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="manual-balances"]',
    title: 'Manual Balances',
    content: 'Manually adjust balances outside the automated matching flow.',
    placement: 'right-end',
  },
  {
    selector: '[data-tour-target="recon-status-management"]',
    title: 'Status Classifications',
    content: 'Configure how matched/unmatched records get categorized.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="gfr-management"]',
    title: 'Global File Reader',
    content: 'Read and process global files for reconciliation.',
    placement: 'right-end',
  },
  {
    selector: '[data-tour-target="file-scheduler"]',
    title: 'File Upload Scheduler',
    content: 'Schedule automated file uploads for reconciliation.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="httum-configuration"]',
    title: 'Upload File Configurations',
    content: 'Configure settings for file uploads.',
    placement: 'right-end',
  },
  {
    selector: '[data-tour-target="summary"]',
    title: 'Summary Configurations',
    content: 'Set up summary-level configurations for reporting.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="branch-maintenance"]',
    title: 'Branches',
    content: 'Manage branches for reconciliation and float configurations.',
    placement: 'right-end',
  },

  // ========== RECONCILIATION ==========
  {
    selector: '[data-tour-target="exceptions-onboarding"]',
    title: 'Exceptions Onboarding',
    content: 'Onboard and manage exceptions in reconciliation.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="engine-context"]',
    title: 'Engine Context',
    content: 'Configure the reconciliation engine context.',
    placement: 'right-end',
  },
  {
    selector: '[data-tour-target="manual-matching"]',
    title: 'Manual Matching',
    content: 'Manually match transactions that require intervention.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="recon-management"]',
    title: 'Recon Management',
    content: 'Manage reconciliation processes and workflows.',
    placement: 'right-end',
  },
  {
    selector: '[data-tour-target="upload-file-records"]',
    title: 'Upload File Records',
    content: 'View and manage uploaded file records.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="rollback"]',
    title: 'Rollback',
    content: 'Roll back reconciliation changes if needed.',
    placement: 'right-end',
  },

  // ========== SETTLEMENT ==========
  {
    selector: '[data-tour-target="settlement-entities"]',
    title: 'Settlement Entities',
    content: 'Configure entities for settlement processes.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="settlement"]',
    title: 'Settlement',
    content: 'Manage settlement transactions and workflows.',
    placement: 'right-end',
  },

  // ========== USERS, AUDITS & HEALTH ==========
  {
    selector: '[data-tour-target="policies"]',
    title: 'Policies',
    content: 'Define and manage system policies.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="roles"]',
    title: 'Roles',
    content: 'Manage user roles and permissions.',
    placement: 'right-end',
  },
  {
    selector: '[data-tour-target="user-management"]',
    title: 'User Management',
    content: 'Add, edit, or remove users in the system.',
    placement: 'right-start',
  },
  {
    selector: '[data-tour-target="audit-trail"]',
    title: 'Audit Trail',
    content: 'Track all system changes and user actions.',
    placement: 'right-end',
  },
  {
    selector: '[data-tour-target="system-health"]',
    title: 'System Health',
    content: 'Monitor the health and performance of the system.',
    placement: 'right-start',
  },
];