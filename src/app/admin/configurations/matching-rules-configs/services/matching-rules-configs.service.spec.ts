import { TestBed } from '@angular/core/testing';

import { MatchingRulesConfigsService } from './matching-rules-configs.service';

describe('MatchingRulesConfigsService', () => {
  let service: MatchingRulesConfigsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MatchingRulesConfigsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
