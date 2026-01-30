import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddHttumConfigComponent } from './add-httum-config.component';

describe('AddHttumConfigComponent', () => {
  let component: AddHttumConfigComponent;
  let fixture: ComponentFixture<AddHttumConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddHttumConfigComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddHttumConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
