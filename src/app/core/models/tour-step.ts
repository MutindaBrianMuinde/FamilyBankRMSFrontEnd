export interface TourStep {

    selector: string;       
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
    expandModuleName?: string;
}
