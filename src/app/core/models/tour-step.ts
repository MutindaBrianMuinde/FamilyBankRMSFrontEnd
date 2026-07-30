export interface TourStep {
  selector: string;
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  expandLevel1?: string;
  expandLevel2?: string;
}