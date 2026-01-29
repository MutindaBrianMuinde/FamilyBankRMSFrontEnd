import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConfirmPairComponent } from './confirm-pair.component';

describe('ConfirmPairComponent', () => {
  let component: ConfirmPairComponent;
  let fixture: ComponentFixture<ConfirmPairComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmPairComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ConfirmPairComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
