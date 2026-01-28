import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/http';
import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from 'src/app/users/services/service.service';
import { HttumRecordsComponent } from '../httum-records/httum-records.component';

@Component({
  selector: 'app-httum-excel',
  standalone: false,
  templateUrl: './httum-excel.component.html',
  styleUrl: './httum-excel.component.sass',
})
export class HttumExcelComponent extends BaseComponent implements OnInit {
  title: any;
  error: any;
  loading: boolean;
  moduleName: any;
  moduleTypeId: any;
  requiredParams: any;
  status: any;

  constructor(
    public dialogRef: MatDialogRef<HttumRecordsComponent>,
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
    this.moduleName = this.data.moduleName;
    console.log("TITLE:::", this.title);
    console.log("STATUS:::", this.status);
    console.log("MODULENAME:::", this.moduleName);
    console.log("MODULETYPEID:::", this.moduleTypeId);
    console.log("DDDDD:::", this.requiredParams);
  }

  generateExcel() {
    if (this.title == 'Generate Pending HTTUM Records Excel'){
      this.status = 'pending'
      this.generateHTTUMExcelReport()
    } else if (this.title == 'Generate Failed HTTUM Record Excel'){
      this.status = 'failed'
      this.generateHTTUMExcelReport()
    } else if (this.title == 'Generate Verified HTTUM Records Excel'){
      this.status = 'verified'
      this.generateHTTUMExcelReport()
    } else if (this.title == 'Generate Auto-Posting Pending Records Excel'){
      this.status = 'pending'
      this.generateAutoPostingHTTUMExcelReport()
    } else if (this.title == 'Generate Auto-Posting Failed Records Excel'){
      this.status = 'failed'
      this.generateAutoPostingHTTUMExcelReport()
    } else if (this.title == 'Generate Auto-Posting Verified Records Excel'){
      this.status = 'verified'
      this.generateAutoPostingHTTUMExcelReport()
    }
  }

  generateHTTUMExcelReport() {
    this.loading = true;
    const dateString = this._datePipe.transform(
      this.requiredParams,
      "yyyy-MM-dd"
    );   
    console.log("DateString::::", dateString)
    const params = new HttpParams()
      .set("postStatus", this.status)
      .set("date", dateString)  
    console.log("dateString@excelreport: ", params);
    this.reconService.generateHTTUMExcelReport(params).subscribe(
      (response) => {
        const a = document.createElement("a");
        document.body.appendChild(a);
        const blob: any = new Blob([response.data], {
          type: "octet/stream",
        });
        const url = window.URL.createObjectURL(blob);
        a.href = url;
        a.download = `HTTUM_FILE_${this.status}_${dateString}.xlsx`;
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

  generateAutoPostingHTTUMExcelReport() {
    this.loading = true;
    const dateString = this._datePipe.transform(
      this.requiredParams,
      "yyyy-MM-dd"
    );   
    console.log("DateString::::", dateString)
    const params = new HttpParams()
      .set("postStatus", this.status)
      .set("date", dateString)  
    console.log("dateString@excelreport: ", params);
    this.reconService.generateAutoPostingHTTUMExcelReport(params).subscribe(
      (response) => {
        const a = document.createElement("a");
        document.body.appendChild(a);
        const blob: any = new Blob([response.data], {
          type: "octet/stream",
        });
        const url = window.URL.createObjectURL(blob);
        a.href = url;
        a.download = `Auto-Posting_${this.status}_${dateString}.xlsx`;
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
