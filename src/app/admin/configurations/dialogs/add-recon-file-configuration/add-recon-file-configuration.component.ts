import { Component, Inject, OnInit } from '@angular/core';
import { UntypedFormGroup, UntypedFormBuilder, Validators } from '@angular/forms';
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from '@angular/material/legacy-dialog';
import { takeUntil } from 'rxjs';
import { FileConfigService } from 'src/app/data/services/file-config.service';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconFileConfigurationComponent } from '../../pages/recon-file-configuration/recon-file-configuration.component';
import { BaseComponent } from 'src/app/shared/components/base/base.component';

@Component({
    selector: 'app-add-recon-file-configuration',
    templateUrl: './add-recon-file-configuration.component.html',
    styleUrls: ['./add-recon-file-configuration.component.sass'],
    standalone: false
})
export class AddReconFileConfigurationComponent extends BaseComponent implements OnInit {
  statusForm: UntypedFormGroup;
  countries: any[];
  rejected: boolean = false;
  currentUser: any;
  postedBy: any;
  canVerify: boolean = false;
  Data: any;
  configId: any;
  configAction: string;

  constructor(
    private fb: UntypedFormBuilder,
    public dialogRef: MatDialogRef<ReconFileConfigurationComponent>,
    @Inject(MAT_DIALOG_DATA) public data,
    private snackbar: SnackbarService,
    private fileService: FileConfigService
  ) {
    super();
  }

  ngOnInit(): void {
    // this.fetchCountries();
    // this.configAction = this.data.action;
    // this.configId = this.data.data.id;
    

    this.statusForm = this.createActionVerifcationForm();
  }

  createActionVerifcationForm(): UntypedFormGroup {
    return this.fb.group({
      fileName: ["", [Validators.required]],
      fileType: ["", [Validators.required]],
      fileExtension: ["", [Validators.required]],
      reconType: ["", [Validators.required]],
      fileDateFormat: ["", [Validators.required]],
      localFilePath: ["", [Validators.required]],
      remoteFilePath: [""],
    });
  }

  // click(){
  //   if(this.configAction == "Update File Config"){
  //     this.upateFileConfig()
  //   }else{
  //     this.createAFileConfig()
  //   }
  // }

  createAFileConfig() {
    this.fileService.createFileConfig(this.statusForm.value)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          if (res.statusCode == 201) {
            this.snackbar.showNotification(res.message, "snackbar-success");
          } else {
            throw new URIError(res.message);
          }

          this.dialogRef.close();
        },
        (err) => {
          throw new UserError(err.message);
        }
      );
  }

  // upateFileConfig() {
  //   this.fileService.updateFileConfigurationStatus(this.configId, this.statusForm.value)
  //     .pipe(takeUntil(this.subject))
  //     .subscribe(
  //       (res) => {
  //         if (res.statusCode == 201) {
  //           this.snackbar.showNotification(res.message, "snackbar-success");
  //         } else {
  //           throw new URIError(res.message);
  //         }

  //         this.dialogRef.close();
  //       },
  //       (err) => {
  //         throw new UserError(err.message);
  //       }
  //     );
  // }
}
