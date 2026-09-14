import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MissingFilesSftpComponent } from './missing-files-sftp.component';

describe('MissingFilesSftpComponent', () => {
  let component: MissingFilesSftpComponent;
  let fixture: ComponentFixture<MissingFilesSftpComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissingFilesSftpComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MissingFilesSftpComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
