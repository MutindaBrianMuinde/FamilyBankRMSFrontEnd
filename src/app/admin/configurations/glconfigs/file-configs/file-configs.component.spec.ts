import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FileConfigsComponent } from './file-configs.component';

describe('FileConfigsComponent', () => {
  let component: FileConfigsComponent;
  let fixture: ComponentFixture<FileConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FileConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FileConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
