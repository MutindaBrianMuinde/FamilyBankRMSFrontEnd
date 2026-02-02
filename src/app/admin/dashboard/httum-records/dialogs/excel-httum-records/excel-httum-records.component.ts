import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/http';
import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from 'src/app/users/services/service.service';
import { HttumRecordsComponent } from '../../httum-records/httum-records.component';

@Component({
  selector: 'app-excel-httum-records',
  standalone: false,
  templateUrl: './excel-httum-records.component.html',
  styleUrl: './excel-httum-records.component.sass',
})
export class ExcelHttumRecordsComponent extends BaseComponent implements OnInit {
  title: any;
  meetingId: any;
  error: any;
  loading: boolean;
  requiredParams: any;
  excelDate: string;
  status: any;
  telcom: any;
  glName: any;
  reconCount: any;

  constructor(
    public dialogRef: MatDialogRef<HttumRecordsComponent>,
    @Inject(MAT_DIALOG_DATA) public data,
    private httumService: ServiceService,
    private _datePipe: DatePipe,
    private snackbar: SnackbarService,
  ) {
    super();
  }

  ngOnInit(): void {
    this.title = this.data.title;
    this.glName = this.data.glName;
    this.telcom = this.data.telcom;
    this.requiredParams = JSON.parse(this.data.date);
    console.log("DDDDD:::", this.requiredParams);
    console.log("gllll:::", this.glName);
    console.log("telcom:::", this.telcom);
  }

  generateExcel() {
    if (this.title == 'Generate Pending HTTUM Records Excel'){
      this.status = 'pending'
      this.generateHTTUMExcelReport()
    } else if (this.title == 'Generate Failed HTTUM Records Excel'){
      this.status = 'failed'
      this.generateHTTUMExcelReport()
    } else if (this.title == 'Generate Posted HTTUM Records Excel'){
      this.status = 'posted'
      this.generateHTTUMExcelReport()
    } else if (this.title == 'Generate Verified HTTUM Records Excel'){
      this.status = 'verified'
      this.generateHTTUMExcelReport()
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
      .set("telcom", this.telcom)
      .set("postStatus", this.status)
      .set("date", dateString)  
    console.log("dateString@excelreport: ", params);
    this.httumService.generateHTTUMExcelReport(params).subscribe(
      (response) => {
        const a = document.createElement("a");
        document.body.appendChild(a);
        const blob: any = new Blob([response.data], {
          type: "octet/stream",
        });
        const url = window.URL.createObjectURL(blob);
        a.href = url;
        a.download = `HTTUM_FILE_${this.telcom}_${this.status}_${dateString}.xlsx`;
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
