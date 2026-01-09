import { TestBed } from '@angular/core/testing';

import { B2cImtService } from './b2c-imt.service';

describe('B2cImtService', () => {
  let service: B2cImtService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(B2cImtService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
