// import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';

@Component({
  selector: 'app-dashboard-filter',
  templateUrl: './dashboard-filter.component.html',
  styleUrl: './dashboard-filter.component.scss',
  standalone: false,
})
export class DashboardFilterComponent {

  @Input() filterConfig: any = {
    filterBySubsidiary: true,
    filterByModuleType: true,
    filterByProcessType: true,
    filterByDate: true,
  }

  subsidiaries: any[]= [
    { id: 1, name: 'KENYA' },
    { id: 2, name: 'UGANDA' },
  ]

  moduleTypes: any[]= [
    { id: 1, name: 'MOBILE' },
    { id: 2, name: 'NOSTROS' },
  ]

  processTypes: any[]= [
    { id: 1, name: 'SETTLEMENT' },
    { id: 2, name: 'UGANDA' },
  ]
  placeholdername: string = 'Select Subsidiary';
  filterForm!: FormGroup;

  constructor(
    private formBuilder: FormBuilder
  ){
    this.filterForm = this.formBuilder.group({
      subsidiary: [''],
      moduleType: [''],
      processType: [''],
      startDate: [''],
      endDate: [''],
    })
  }

}
