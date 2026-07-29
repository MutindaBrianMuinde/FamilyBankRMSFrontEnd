import { TestBed } from '@angular/core/testing';

import { DownloadFiles } from './download-files';

describe('DownloadFiles', () => {
  let service: DownloadFiles;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DownloadFiles);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
