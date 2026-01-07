import { TestBed } from '@angular/core/testing';

import { AnalyticsCardBuilderService } from './analytics-card-builder.service';

describe('AnalyticsCardBuilderService', () => {
  let service: AnalyticsCardBuilderService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AnalyticsCardBuilderService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
