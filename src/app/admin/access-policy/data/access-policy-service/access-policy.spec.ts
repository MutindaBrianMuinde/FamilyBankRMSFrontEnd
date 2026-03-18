import { TestBed } from '@angular/core/testing';

import { AccessPolicy } from './access-policy';

describe('AccessPolicy', () => {
  let service: AccessPolicy;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AccessPolicy);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
