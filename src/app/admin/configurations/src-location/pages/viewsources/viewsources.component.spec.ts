import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewsourcesComponent } from './viewsources.component';

describe('ViewsourcesComponent', () => {
  let component: ViewsourcesComponent;
  let fixture: ComponentFixture<ViewsourcesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewsourcesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewsourcesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
