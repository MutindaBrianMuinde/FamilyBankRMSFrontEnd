export interface AnalyticsItem {
  status: string;
  count: number;
  icon?: string;
}

export type CardType = 'single' | 'multi';

export interface CardConfig {
  type: CardType;
  cardData: AnalyticsItem[];
}
