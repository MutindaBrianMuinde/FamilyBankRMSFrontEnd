import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddFileConfigsComponent } from './add-file-configs.component';

describe('AddFileConfigsComponent', () => {
  let component: AddFileConfigsComponent;
  let fixture: ComponentFixture<AddFileConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddFileConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddFileConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
