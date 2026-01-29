import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewHttumComponent } from './view-httum.component';

describe('ViewHttumComponent', () => {
  let component: ViewHttumComponent;
  let fixture: ComponentFixture<ViewHttumComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewHttumComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewHttumComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
