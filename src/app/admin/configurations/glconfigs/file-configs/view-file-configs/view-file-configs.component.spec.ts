import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewFileConfigsComponent } from './view-file-configs.component';

describe('ViewFileConfigsComponent', () => {
  let component: ViewFileConfigsComponent;
  let fixture: ComponentFixture<ViewFileConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewFileConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewFileConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
