import { Injectable, signal } from '@angular/core';
import { AnalyticsItem, CardConfig } from '../../models/analytics.model';

@Injectable({ providedIn: 'root' })
export class AnalyticsCardBuilderService {

  // public signal the component will consume
  readonly cards = signal<CardConfig[]>([]);

  buildCards(
    statusClassifications: string[],
    analyticsResponse: AnalyticsItem[]
  ): void {
    const analyticsItems = analyticsResponse
    console.log('Analytics Items:', analyticsItems);
    const totalSlots = statusClassifications.length + 1;
    console.log('Total Slots:', totalSlots);
    if (totalSlots <= 3) {
      console.log('Building single cards');
      this.cards.set(this.buildSingleCards(analyticsItems));
      console.log('Built Cards:', this.cards());

      return;
    }
    console.log('Building multi cards');
    this.cards.set(this.buildMultiCards(analyticsItems, totalSlots));
    console.log('Built Cards:', this.cards());
  }

  // -------------------------
  // helpers
  // -------------------------

  private normalizeAnalytics(
    response: Record<string, number>
  ): AnalyticsItem[] {
    return Object.entries(response).map(([status, count]) => ({
      status,
      count,
    }));
  }

  private buildSingleCards(items: AnalyticsItem[]): CardConfig[] {
    return items.map(item => ({
      type: 'single',
      cardData: [item],
    }));
  }

  private buildMultiCards(
    items: AnalyticsItem[],
    totalSlots: number
  ): CardConfig[] {
    const chunkSize = Math.ceil(totalSlots / 3);
    const chunks = this.chunk(items, chunkSize);
    console.log('Chunks:', chunks);
    return chunks.slice(0, 3).map(chunk => ({
      type: 'multi',
      cardData: chunk,
    }));
  }

  private chunk<T>(array: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      result.push(array.slice(i, i + size));
    }
    return result;
  }
}
