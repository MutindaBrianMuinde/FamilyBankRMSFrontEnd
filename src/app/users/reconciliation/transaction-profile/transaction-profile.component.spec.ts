import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TransactionProfileComponent } from './transaction-profile.component';

describe('TransactionProfileComponent', () => {
  let component: TransactionProfileComponent;
  let fixture: ComponentFixture<TransactionProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TransactionProfileComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TransactionProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
