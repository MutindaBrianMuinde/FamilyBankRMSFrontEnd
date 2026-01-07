// import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { DateRangePickerComponent } from '../date-range-picker/date-range-picker.component';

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
    private formBuilder: FormBuilder,
    private dialog: MatDialog,
  ){
    this.filterForm = this.formBuilder.group({
      subsidiary: [''],
      moduleType: [''],
      processType: [''],
      startDate: [''],
      endDate: [''],
    })
  }

  openDatePicker(){
    this.dialog.open(DateRangePickerComponent, {
      // width: '800px',
      maxHeight: '85vh',
      // data: {
      //   mode: 'single-date'
      // }
    });
  }
}
