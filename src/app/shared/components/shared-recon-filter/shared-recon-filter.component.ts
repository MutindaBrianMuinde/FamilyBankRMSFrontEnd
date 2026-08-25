import { ChangeDetectorRef, Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

@Component({
  standalone: false,
  selector: 'app-shared-recon-filter',
  templateUrl: './shared-recon-filter.component.html',
  styleUrl: './shared-recon-filter.component.scss'
})
export class SharedReconFilterComponent {

  filters: any = {
    currency: {
      defaultValue: null,
      validators: [Validators.required],
    },
    telco: {
      defaultValue: null,
      validators: [Validators.required],
    },
    session: {
      defaultValue: null,
      validators: [Validators.required],
    },
    serial: {
      defaultValue: null,
      validators: [Validators.required],
    }
  }
  reconDetailsForm!: FormGroup;
  loading: boolean = false
  dataLoading: boolean = false
  currencies: any[] = [];
  telcos: any[] = [];
  sessions: any[] = [];
  serials: any[] = [];

  constructor(
    private dialogRef: MatDialogRef<SharedReconFilterComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private formBuilder: FormBuilder,
    private configService: ConfigshandlerService,
    private snackbar: NotificationToastService,
  ){

  }
  
  ngOnInit(): void {
    this.buildForm()
    this.getCurrencies();
  }

  buildForm(){
    this.reconDetailsForm = this.formBuilder.group(
      Object.fromEntries(
        this.data.enabledFilters.map( (filter: any) => [filter, [this.filters[filter].defaultValue, this.filters[filter].validators]] )
      )
    )
  }

  exists(controlName: string): boolean{
    return this.reconDetailsForm.get(controlName) ? true : false
  }


  getCurrencies(){
     this.dataLoading = true;

    this.configService.getAllCurrencies(0, 100, "", "asc").subscribe({
      next: (res: any) => {
        this.currencies = res.result?.data || [];
        this.dataLoading = false;
      },
      error: (err) => {
        console.error("Error loading currencies:", err);
        this.snackbar.alertError(
          "Failed to load currencies: " + err.message
        );
        this.dataLoading = false;
      },
    });
  }

  getTelcos(){

  }

  getSessions(){

  }

  getSerials(){

  }


  getDialogTitle(): string{
    return 'Add Recon'
  }

  onClose() {
    this.dialogRef.close();
  }

  onSubmit(){
    this.dialogRef.close(this.reconDetailsForm.value)
  }

}
