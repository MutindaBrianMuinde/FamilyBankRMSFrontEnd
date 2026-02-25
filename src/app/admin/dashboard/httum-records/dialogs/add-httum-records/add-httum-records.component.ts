import { Component, Inject, OnInit, ViewChild } from '@angular/core';
import { FormGroup, FormBuilder, FormArray, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Subject } from 'rxjs';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from 'src/app/users/services/service.service';
import { ViewHttumRecordsComponent } from '../../view-httum-records/view-httum-records.component';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-add-httum-records',
  standalone: false,
  templateUrl: './add-httum-records.component.html',
  styleUrl: './add-httum-records.component.sass',
})
export class AddHttumRecordsComponent implements OnInit {
  genForm: FormGroup;
  isLoading: boolean = false;
  displayedColumns: string[] = ['forAcid', 'accCurrency', 'tranType', 'amount', 'narration', 'actions'];
  
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  dataSource: MatTableDataSource<any>;
  formData: any;
  formReady = false;
  destroy$: Subject<boolean> = new Subject<boolean>();

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<ViewHttumRecordsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private snackbar: SnackbarService,
    private snackBar: MatSnackBar,
    private httumService: ServiceService,
  ) {
    this.genForm = this.fb.group({
      particulars: this.fb.array([])
    });
    this.dataSource = new MatTableDataSource();
  }

  ngOnInit(): void {
    console.log('Dialog data:', this.data);
    this.initializeForm();
    setTimeout(() => {
      this.formReady = true;
      console.log('Form initialized:', this.genForm.value);
    });
  }

  get particularsArray(): FormArray {
    return this.genForm.get('particulars') as FormArray;
  }

  initializeForm(): void {
    const particulars = this.data.rowData?.particulars || [];
    const formArray = this.genForm.get('particulars') as FormArray;
    
    // Clear existing controls
    while (formArray.length) {
      formArray.removeAt(0);
    }
    
    // Add new controls
    particulars.forEach(particular => {
      formArray.push(this.createParticularFormGroup(particular));
    });
    
    this.dataSource.data = formArray.value;
  }

  createParticularFormGroup(particular: any): FormGroup {
    return this.fb.group({
      id: [particular.id || null],
      forAcid: [particular.forAcid || '', Validators.required],
      accCurrency: [particular.accCurrency || '', Validators.required],
      solId: [particular.solId || '', Validators.required],
      tranType: [particular.tranType || '', Validators.required],
      amount: [particular.amount || '', Validators.required],
      narration: [particular.narration || '', Validators.required],
      valueDate: [particular.valueDate || '', Validators.required],
      headerFK: [particular.headerFK || '', Validators.required],
    });
  }

  onSubmit() {
    if (this.genForm.invalid) {
      return;
    }

    this.isLoading = true;

    const updates = this.particularsArray.value.map(particular => {
      // body INCLUDES id
      return this.httumService
        .updateHTTUM(particular.id, particular)
        .toPromise();
    });

    Promise.all(updates)
      .then(() => {
        this.dialogRef.close(true);
        const successMessage = "HTTUM Records updated successfully";
        this.snackBar.open(successMessage, 'Close', { duration: 2000 });
        // this.snackbar.showNotification("HTTUM Records updated successfully", "snackbar-success");
      })
      .catch(err => {
        this.dialogRef.close();
        const errorMessage = err.message;
        this.snackBar.open(errorMessage, 'Close', { duration: 2000 });
        // this.snackbar.showErrorNotification(err.message);
      });
  }
}
