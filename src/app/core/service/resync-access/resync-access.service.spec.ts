import { TestBed } from '@angular/core/testing';

import { ResyncAccessService } from './resync-access.service';

describe('ResyncAccessService', () => {
  let service: ResyncAccessService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ResyncAccessService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
