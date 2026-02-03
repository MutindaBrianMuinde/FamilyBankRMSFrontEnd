import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VerifyHttumComponent } from './verify-httum.component';

describe('VerifyHttumComponent', () => {
  let component: VerifyHttumComponent;
  let fixture: ComponentFixture<VerifyHttumComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyHttumComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VerifyHttumComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
