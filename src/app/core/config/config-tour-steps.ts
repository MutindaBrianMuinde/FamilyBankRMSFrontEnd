// core/config/config-tour-steps.ts
import { TourStep } from "../models/tour-step";

export const CONFIG_TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour-target="ConfigurationsModule"]',
    title: 'Primary Configurations',
    content: 'Start here — subsidiary, currency, module types, GL maintenance, and file configs all live under this menu.',
    placement: 'right',
  },
  {
    selector: '[data-tour-target="src-location-management"]',
    title: 'File Source',
    content: 'Define where reconciliation files are pulled from.',
    placement: 'right',
  },
  {
    selector: '[data-tour-target="matching-configurations-management"]',
    title: 'Matching Configurations',
    content: 'Set the rules used to match transactions across sources.',
    placement: 'right',
  },
  {
    selector: '[data-tour-target="manual-balances"]',
    title: 'Manual Balances',
    content: 'Manually adjust balances outside the automated matching flow.',
    placement: 'right',
  },
  {
    selector: '[data-tour-target="recon-status-management"]',
    title: 'Status Classifications',
    content: 'Configure how matched/unmatched records get categorized.',
    placement: 'right',
  },
];