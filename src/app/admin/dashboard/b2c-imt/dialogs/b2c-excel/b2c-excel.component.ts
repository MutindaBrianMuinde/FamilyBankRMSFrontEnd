import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/http';
import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconciliationDashboardComponent } from 'src/app/users/reconciliation/reconciliation-dashboard/reconciliation-dashboard.component';
import { ServiceService } from 'src/app/users/services/service.service';

@Component({
  selector: 'app-b2c-excel',
  standalone: false,
  templateUrl: './b2c-excel.component.html',
  styleUrl: './b2c-excel.component.sass'
})
export class B2cExcelComponent extends BaseComponent implements OnInit{
  reconName: string = 'B2C IMT';
  title: any;
  error: any;
  loading: boolean;
  moduleTypeId: any;
  requiredParams: any;
  status: any;

  constructor(
    public dialogRef: MatDialogRef<ReconciliationDashboardComponent>,
    @Inject(MAT_DIALOG_DATA) public data,
    private snackbar: SnackbarService,
    private _datePipe: DatePipe,
    private reconService: ServiceService,
  ) {
    super();
  }

  ngOnInit(): void {
    const data = this.data
    this.title = data.title;
    this.status = data.status;
    this.requiredParams = JSON.parse(this.data.date);
    this.moduleTypeId = this.data.moduleTypeId;
    console.log("TITLE:::", this.title);
    console.log("STATUS:::", this.status);
    console.log("MODULETYPEID:::", this.moduleTypeId);
    console.log("DDDDD:::", this.requiredParams);
  }

  generateExcel() {

    if (this.title == "Generate Match Transactions Records Excel") {
      // this.status = 'Match';
      this.generateReport();
    } else if (this.title == `Generate ${this.status} Transactions Records Excel`) {
      // this.status = 'Exception';
      this.generateReport();
    } else if (this.title == "Generate Pending Transactions Records Excel") {
      // this.status = 'Pending';
      this.generateReport();
    } else if (this.title == `Generate ${this.status} Transactions Records Excel`) {
      // this.status = '*';
      this.generateReport();
    } else if (this.title == "Generate Manual Transactions Records Excel") {
      // this.status = 'Manual';
      this.generateReport();
    } else if (this.title == `Generate ${this.status} Transactions Records Excel`){
      // this.status = this.status == 'AutoReversal' ? 'AUTOREVERSAL' : 'AUTOREVERSALS'
      this.generateReport()
    } else if (this.title == 'Generate Charge Transactions Records Excel'){
      // this.status = 'Charge'
      this.generateReport()
    } else if (this.title == 'Generate Failed Transactions Records Excel'){
      // this.status = 'Failed'
      this.generateReport()
    } else if (this.title == 'Generate Spillover Transactions Records Excel'){
      // this.status = 'Spillover'
      this.generateReport()
    } else if (this.title == 'Generate PaidIn Transactions Records Excel'){
      // this.status = 'PaidIn'
      this.generateReport()
    } else if (this.title == 'Generate Debit Transactions Records Excel'){
      // this.status = 'Debit'
      this.generateReport()
    } else if (this.title == 'Generate Finacle Charges Transactions Records Excel'){
      // this.status = 'FinCharges'
      this.generateReport()
    }
  }



  generateReport() {
    this.loading = true;

    const dateString = this._datePipe.transform(
      this.requiredParams,
      "yyyy-MM-dd"
    );   
    console.log("DateString::::", dateString)
    const params = new HttpParams()
      .set("date", dateString)  
      .set("moduleId", this.moduleTypeId)
      .set("status", this.status)
    console.log("dateString@excelreport: ", params);
    this.reconService.generateExcelReport(params).subscribe(
      (response) => {
        const a = document.createElement("a");
        document.body.appendChild(a);
        const blob: any = new Blob([response.data], {
          type: "octet/stream",
        });
        const url = window.URL.createObjectURL(blob);
        a.href = url;
        const filename = response.filename || "Report";
        // a.download = `Archived ${this.reconName} All Report.xlsx`;
        // a.download = response.data.filename;
        a.download = `${this.status}_Report_${dateString}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);

        this.loading = false;

        this.snackbar.showNotification(
          "Report generated successfully",
          "snackbar-success"
        );

        this.dialogRef.close()
      },
      (err) => {
        this.error = err;
        this.loading = false;

        this.snackbar.showNotification(
          "Excel File could not be generated",
          "snackbar-danger"
        );
      }
    );
  }

  onCancel() {
    this.dialogRef.close();
  }
}
