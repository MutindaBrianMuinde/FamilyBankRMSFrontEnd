import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewHttumConfigComponent } from './view-httum-config.component';

describe('ViewHttumConfigComponent', () => {
  let component: ViewHttumConfigComponent;
  let fixture: ComponentFixture<ViewHttumConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewHttumConfigComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewHttumConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
