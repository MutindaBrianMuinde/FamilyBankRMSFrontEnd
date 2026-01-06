import { TestBed } from '@angular/core/testing';

import { ConfigshandlerService } from './configshandler.service';

describe('ConfigshandlerService', () => {
  let service: ConfigshandlerService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ConfigshandlerService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
