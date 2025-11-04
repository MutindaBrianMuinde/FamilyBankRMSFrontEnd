import { Component, Inject, OnInit } from "@angular/core";
import { UntypedFormGroup, UntypedFormBuilder, Validators } from "@angular/forms";
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from "@angular/material/legacy-dialog";
import { takeUntil } from "rxjs";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { AtmConfigService } from "src/app/data/services/atm-config.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigurationsComponent } from "../../pages/configurations/configurations.component";
import {UserError} from "../../../../shared/data/error";

@Component({
    selector: "app-update-atm-config-status",
    templateUrl: "./update-atm-config-status.component.html",
    styleUrls: ["./update-atm-config-status.component.sass"],
    standalone: false
})
export class UpdateAtmConfigStatusComponent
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
  requestId: any;
  statuses: string[] = ["Active", "Inactive", "Test"]

  constructor(
    private fb: UntypedFormBuilder,
    public dialogRef: MatDialogRef<ConfigurationsComponent>,
    @Inject(MAT_DIALOG_DATA) public data,
    private tokenService: TokenStorageService,
    private snackbar: SnackbarService,
    private atmConfigService: AtmConfigService
  ) {
    super();
  }

  ngOnInit(): void {
    this.fetchCountries();
    this.Data = this.data.data;

    this.statusForm = this.createActionVerifcationForm();
  }

  createActionVerifcationForm(): UntypedFormGroup {
    return this.fb.group({
      status: [""],
      terminalId: [this.Data.terminalId],
    });
  }

  createATMConfig() {
    console.log("status Form ", this.statusForm.value)
    this.atmConfigService
      .updateATMConfigStatus(this.statusForm.value)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          if (res.statusCode == 201) {
            this.snackbar.showNotification(res.message, "snackbar-success");
          } else {
            throw new UserError(res.message);
          }

          this.dialogRef.close();
        },
        (err) => {
          this.snackbar.showNotification(
            "Something went wrong, record was not added !",
            "snackbar-danger"
          );
        }
      );
  }

  fetchCountries() {
    this.atmConfigService
      .fecthCountries()
      .pipe(takeUntil(this.subject))
      .subscribe((res) => {
        console.log("Countries", res);

        this.countries = res;
      });
  }
}
