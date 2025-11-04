import { Component, Inject, OnInit } from "@angular/core";
import { ReconFileConfigurationComponent } from "../../pages/recon-file-configuration/recon-file-configuration.component";
import { UntypedFormGroup, UntypedFormBuilder, Validators } from "@angular/forms";
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from "@angular/material/legacy-dialog";
import { takeUntil } from "rxjs";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { AtmConfigService } from "src/app/data/services/atm-config.service";
import { UserError } from "src/app/shared/data/error";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { FilesService } from "src/app/data/fileconversion/files.service";
import { FileConfigService } from "src/app/data/services/file-config.service";

@Component({
    selector: "app-add-recon-file-config",
    templateUrl: "./add-recon-file-config.component.html",
    styleUrls: ["./add-recon-file-config.component.sass"],
    standalone: false
})
export class AddReconFileConfigComponent
  extends BaseComponent
  implements OnInit
{
  actionItemDetails: any;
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
    this.configAction = this.data.action;
    this.configId = this.data.data.id;
    
    console.log("Update File Config Details", this.data);
    this.statusForm = this.createActionVerifcationForm();

    if (this.data.action == "Update File Config") {
      this.statusForm = this.createActionVerifcationForm();

      this.statusForm.patchValue({
        fileName: this.data.data.fileName,
        fileType: this.data.data.fileType,
        fileExtension: this.data.data.fileExtension,
        reconType: this.data.data.reconType,
        fileDateFormat: this.data.data.fileDateFormat,
        localFilePath:  this.data.data.localFilePath,
        remoteFilePath: this.data.data.remoteFilePath,
      });
    } 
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

  click(){
    if(this.configAction == "Update File Config"){
      this.upateFileConfig()
    }else{
      this.createAFileConfig()
    }
  }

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

  upateFileConfig() {
    this.fileService.updateFileConfigurationStatus(this.configId, this.statusForm.value)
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

  // fetchCountries() {
  //   this.atmConfigService
  //     .fecthCountries()
  //     .pipe(takeUntil(this.subject))
  //     .subscribe((res) => {
  //       console.log("Countries", res);

  //       this.countries = res;
  //     });
  // }
}
