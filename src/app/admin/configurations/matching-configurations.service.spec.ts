import { TestBed } from '@angular/core/testing';

import { MatchingConfigurationsService } from './matching-configurations.service';

describe('MatchingConfigurationsService', () => {
  let service: MatchingConfigurationsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MatchingConfigurationsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
