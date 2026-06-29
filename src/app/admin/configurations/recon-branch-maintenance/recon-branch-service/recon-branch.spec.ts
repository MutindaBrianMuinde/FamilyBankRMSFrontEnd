import { TestBed } from '@angular/core/testing';

import { ReconBranch } from './recon-branch';

describe('ReconBranch', () => {
  let service: ReconBranch;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ReconBranch);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
