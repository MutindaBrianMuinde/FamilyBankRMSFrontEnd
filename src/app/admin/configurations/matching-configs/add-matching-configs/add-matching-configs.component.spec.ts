import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddMatchingConfigsComponent } from './add-matching-configs.component';

describe('AddMatchingConfigsComponent', () => {
  let component: AddMatchingConfigsComponent;
  let fixture: ComponentFixture<AddMatchingConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddMatchingConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddMatchingConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
