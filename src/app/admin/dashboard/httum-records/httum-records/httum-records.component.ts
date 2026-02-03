import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import Swal from 'sweetalert2';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { BehaviorSubject, Subject, takeUntil } from 'rxjs';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { ViewHttumRecordsComponent } from '../dialogs/view-httum-records/view-httum-records.component';
import { ExcelHttumRecordsComponent } from '../dialogs/excel-httum-records/excel-httum-records.component';
import { DatePipe } from '@angular/common';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

@Component({
  selector: 'app-httum-records',
  standalone: false,
  templateUrl: './httum-records.component.html',
  styleUrl: './httum-records.component.sass',
})
export class HttumRecordsComponent implements OnInit {
  dateForm: FormGroup = new FormGroup({
    moduleName: new FormControl("", Validators.required),
    date: new FormControl("", Validators.required),
  });

  httumDataMap: Record<string, any[]> = {
    PENDING: [],
    VERIFIED: [],
    POSTED: [],
    FAILED: []
  };

  pendingRecords: number = 0;
  verifiedRecords: number = 0;
  postedRecords: number = 0;
  failedRecords: number = 0;

  isLoading = true;
  selectedModuleTypeId!: number;
  destroy$: Subject<boolean> = new Subject<boolean>();
  moduleTypes: { id: number; name: string }[] = [];

  pendingColumns = [
    { label: "Select", field: "select" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  approvedColumns = [
    { label: "ID", field: "id" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  postedColumns = [
    { label: "ID", field: "id" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  failedColumns = [
    { label: "ID", field: "id" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Error Descr", field: "errorDescription" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  pendingActions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewHTTUMConfig(row)
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editHTTUMConfig(row),
    },
  ];

  action = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewHTTUMConfig(row)
    },
  ];

  selectedTabIndex: number = 0;
  maxDate = new Date().toISOString().split("T")[0];

  constructor(
    private _datePipe: DatePipe,
    private router: Router,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    private httumService: ServiceService,
    private configService: ConfigshandlerService,
  ) {}

  ngOnInit(): void {
    this.getModules();

    // Watch for form changes
    this.dateForm.valueChanges.pipe(
      takeUntil(this.destroy$)
    ).subscribe(() => {
      if (this.dateForm.valid) {
        this.fetchRecords();
      }
    });
  }

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
  }

  selectedDate: string = "";
  onDateChange(event) {
    const date = event.value;
    this.selectedDate = this._datePipe.transform(date, "MM/dd/yyyy")
  }

  async onModuleTypeChange(moduleTypeId: number) {
    console.log("Selected Module Type ID:", moduleTypeId);
    this.selectedModuleTypeId = +moduleTypeId;
    this.dateForm.get('moduleTypeId')?.setValue(this.selectedModuleTypeId);

    this.fetchRecords();
  }

  fetchRecords(): void {
    Object.keys(this.httumDataMap).forEach(status =>
      this.loadHTTUMByStatus(status)
    );    
  }

  getModules(): void {
    this.isLoading = true;

    this.configService
      .getAllModuleTypes(0, 10, "id", 'desc')
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res.result?.data || []).map((item: any) => ({
            id: item.id,
            name: item.moduleName
          }));

          console.log('Fetched module types:', this.moduleTypes);
          this.isLoading = false;
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.isLoading = false;
        }
      });
  }

  loadHTTUMByStatus(status: string): void {
    this.isLoading = true;

    const params = new HttpParams()
      .set("page", 0)
      .set("size", 10)
      .set('moduleName', this.dateForm.value.moduleName)
      .set('date', this.dateForm.value.date)
      .set('status', status);
    this.httumService.fetchAllHTTUM(params).subscribe({
      next: (res: any) => {
        console.log('response', res);
        this.httumDataMap[status] = (res.data || []).map(record => {
        const firstParticular = record.particulars?.[0] || {};

        return {
          ...record,
          narration: firstParticular.narration || '',
          forAcid: firstParticular.tranType === 'C' ? firstParticular.forAcid : '',
          forDebit: firstParticular.tranType === 'D' ? firstParticular.forAcid : '',
          amount: record.amount
        };
      });
        this.isLoading = false;
      },
      error: (err) => {
        console.error(`Error loading ${status} httum:`, err);
        this.isLoading = false;
      }
    });
  }

  // getAllPending(page, size): void {
  //   this.isLoading = true;

  //   let params = new HttpParams()
  //     .set("page", page)
  //     .set("size", size)
  //     .set('moduleName', this.dateForm.value.moduleName)
  //     .set('date', this.dateForm.value.date)
  //     .set("status", "pending")
  //   this.httumService.fetchAllHTTUM(params).subscribe({
  //     next: (res: any) => {
  //       console.log("Pending httum loaded:", res);
  //       const data = res || [];
  //       this.pendingHTTUM = data;
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error loading pending httum:", err);
  //       this.isLoading = false;
  //     },
  //   });
  // }

  // getAllVerified(page, size): void {
  //   this.isLoading = true;

  //   let params = new HttpParams()
  //     .set("page", page)
  //     .set("size", size)
  //     .set('moduleName', this.dateForm.value.moduleName)
  //     .set('date', this.dateForm.value.date)
  //     .set("status", "verified")
  //   this.httumService.fetchAllHTTUM(params).subscribe({
  //     next: (res: any) => {
  //       console.log("Approved httum loaded:", res);
  //       const data = res || [];
  //       this.approvedHTTUM = data;
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error loading approved httum:", err);
  //       this.isLoading = false;
  //     },
  //   });
  // }

  // getAllPosted(page, size): void {
  //   this.isLoading = true;

  //   let params = new HttpParams()
  //     .set("page", page)
  //     .set("size", size)
  //     .set('moduleName', this.dateForm.value.moduleName)
  //     .set('date', this.dateForm.value.date)
  //     .set("status", "posted")
  //   this.httumService.fetchAllHTTUM(params).subscribe({
  //     next: (res: any) => {
  //       console.log("Approved httum loaded:", res);
  //       const data = res || [];
  //       this.postedHTTUM = data;
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error loading approved httum:", err);
  //       this.isLoading = false;
  //     },
  //   });
  // }

  // getAllFailed(page, size): void {
  //   this.isLoading = true;

  //   let params = new HttpParams()
  //     .set("page", page)
  //     .set("size", size)
  //     .set('moduleName', this.dateForm.value.moduleName)
  //     .set('date', this.dateForm.value.date)
  //     .set("status", "failed")
  //   this.httumService.fetchAllHTTUM(params).subscribe({
  //     next: (res: any) => {
  //       console.log("Pending deletion httum loaded:", res);
  //       const data = res || [];
  //       this.failedHTTUM = data;
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error loading pending deletion httum:", err);
  //       this.isLoading = false;
  //     },
  //   });
  // }

  addHTTUMConfig(): void {
    console.log('Navigating to add HTTUM config...');
    this.router.navigate(['/admin/dashboard/httum-config/add']);
  }

  viewHTTUMConfig(row: any) {
    this.dialog.open(ViewHttumRecordsComponent, {
      width: '69%',
      data: { httum: row, title: "Pending HTTUM" }
    });
    console.log('dialog', this.dialog)
  }

  editHTTUMConfig(row: any): void {
    console.log('Edit clicked for row:', row);
    this.router.navigate(['edit', row.id], { 
      relativeTo: this.route,
      state: { httumConfig: row }
    });
  }

  updateSearch(event:any[],status){
    this.searchGen(event[0], event[1], event[2], status)
  }

  searchGen(page, size, value: string, status) {
    const params = new HttpParams()
      .set("page", page)
      .set("size", size)
      .set("status", status)
      .set('reconType', this.dateForm.value.moduleName)
      .set("searchValue", value)
    this.httumService
      .globalHTTUMSearch(params)
      .subscribe({
        next: (res) => {
          console.log("search data", res)
          this.isLoading = false;
          this.httumDataMap[status] = res.entity.data || [];
        },
      });
  }

  generateExcelReport(data): void {
    const date = this._datePipe.transform(this.dateForm.value.date, "yyyy-MM-dd");
    const requiredParams = JSON.stringify(date);
    this.dialog.open(ExcelHttumRecordsComponent, {
      width: '650px',
      disableClose: true,
      data: {
        title: data,
        date: requiredParams,
        moduleName: this.dateForm.value.moduleName
      },
    });
    console.log("Report generation dialog opened, for data:", {
      title: data,
      date: requiredParams,
      moduleName: this.dateForm.value.moduleName
    });
  }

  approveHTTTUMConfig(data) {
    console.log('data', data);
    if (data.approvalStatus === 'PENDING_DELETE') {
      Swal.fire({
        title: "Delete HTTUM Configuration",
        text: "Are you sure you want to verify the deletion of the configuration with id: " + data.id + "?",
        icon: 'warning',
        width: '580px',
        showCancelButton: true,
        confirmButtonText: "Verify",
        customClass: {
          title: 'swal-custom-title',
          popup: 'swal-custom-popup',
          confirmButton: 'swal-custom-confirm-button'
        }
      }).then((result) => {
        if (result.isConfirmed) {
          this.httumService.verifyHTTUMConfig(data.id).subscribe(
            (response) => {
              console.log('Response:', response.message);
              if (response.statusCode === 200) {
                const verifiedInfo = `Verified deletion of record: ${data.id}, ...`;
                Swal.fire('Deleted!', verifiedInfo, 'success');
                this.fetchRecords();
              } else {
                Swal.fire('Error!', 'Error verifying deletion of record', 'error');
              }
            }
          );
        } else if (result.isDenied) {
          Swal.fire("Not Verified", "", "info");
        }
      });
    } else if (data.approvalStatus === 'PENDING') {
      Swal.fire({
        title: 'Approve HTTUM Configuration',
        text: `Are you sure you want to approve this configuration with id: ${data.id}?`,
        icon: 'warning',
        width: '580px',
        showCancelButton: true,
        confirmButtonText: "Verify",
        customClass: {
          title: 'swal-custom-title',
          popup: 'swal-custom-popup',
          confirmButton: 'swal-custom-confirm-button'
        }
      }).then((result) => {
        if (result.isConfirmed) {
          this.httumService.verifyHTTUMConfig(data.id).subscribe(
            (response) => {
              console.log('Response:', response.message);
              if (response.statusCode === 200) {
                const verifiedInfo = `Approved record: ${data.id}, ...`;
                Swal.fire('Approved!', verifiedInfo, 'success');              
                this.fetchRecords();
              } else {
                Swal.fire('Error!', 'Error approving record', 'error');
              }
            }
          )
        } else if (result.isDenied) {
          Swal.fire("Not Verified", "", "info");
        }
      });
    }
  }

  deleteHTTUMConfig(data) {
    console.log('data', data);
    Swal.fire({
      title: 'Delete HTTUM Configuration',
      text: `Are you sure you want to delete this configuration with id: ${data.id}?`,
      icon: 'warning',
      width: '580px',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
    }).then((result) => {
      if (result.isConfirmed) {
        this.httumService.deleteHTTUMConfig(data.id).subscribe(
          (response) => {
            console.log('Response:', response.message);
            const deletedInfo = `Deleted record: ${data.id}, ...`;
            Swal.fire('Deleted!', deletedInfo, 'success');
            this.fetchRecords();
          },
          (error) => {
            Swal.fire('Error!', 'Error deleting record', 'error');
          }
        );
      }
    });
  }
}
