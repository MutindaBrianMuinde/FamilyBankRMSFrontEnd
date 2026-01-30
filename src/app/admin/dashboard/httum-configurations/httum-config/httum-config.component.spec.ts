import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HttumConfigComponent } from './httum-config.component';

describe('HttumConfigComponent', () => {
  let component: HttumConfigComponent;
  let fixture: ComponentFixture<HttumConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttumConfigComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HttumConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
