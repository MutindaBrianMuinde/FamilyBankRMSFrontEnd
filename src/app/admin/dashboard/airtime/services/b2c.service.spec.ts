import { TestBed } from '@angular/core/testing';

import { B2cService } from './b2c.service';

describe('B2cService', () => {
  let service: B2cService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(B2cService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
