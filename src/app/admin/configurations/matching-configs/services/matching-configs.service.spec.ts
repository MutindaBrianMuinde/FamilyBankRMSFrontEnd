import { TestBed } from '@angular/core/testing';

import { MatchingConfigsService } from './matching-configs.service';

describe('MatchingConfigsService', () => {
  let service: MatchingConfigsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MatchingConfigsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
