import { TestBed } from '@angular/core/testing';

import { MaintainSrcLocationService } from './maintain-src-location.service';

describe('MaintainSrcLocationService', () => {
  let service: MaintainSrcLocationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MaintainSrcLocationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
