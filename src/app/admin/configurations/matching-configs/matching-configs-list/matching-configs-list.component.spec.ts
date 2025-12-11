import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatchingConfigsListComponent } from './matching-configs-list.component';

describe('MatchingConfigsListComponent', () => {
  let component: MatchingConfigsListComponent;
  let fixture: ComponentFixture<MatchingConfigsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MatchingConfigsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MatchingConfigsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
