import { Component, Inject, OnInit, ViewChild } from "@angular/core";
import { UntypedFormBuilder, UntypedFormGroup, Validators } from "@angular/forms";
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from "@angular/material/legacy-dialog";
import { takeUntil } from "rxjs";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigurationsComponent } from "../../pages/configurations/configurations.component";
import { AtmConfigService } from "src/app/data/services/atm-config.service";
import {UserError} from "../../../../shared/data/error";

@Component({
    selector: "app-add-atm-config",
    templateUrl: "./add-atm-config.component.html",
    styleUrls: ["./add-atm-config.component.sass"],
    standalone: false
})
export class AddAtmConfigComponent extends BaseComponent implements OnInit {
  actionItemDetails: any;
  statusForm: UntypedFormGroup;
  countries: any[];
  rejected: boolean = false;
  currentUser: any;
  postedBy: any;
  canVerify: boolean = false;
  Data: any;
  requestId: any;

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
    this.statusForm = this.createActionVerifcationForm();
  }

  createActionVerifcationForm(): UntypedFormGroup {
    return this.fb.group({
      atmname: ["", [Validators.required]],
      atmofficeGL: ["", [Validators.required]],
      country: ["", [Validators.required]],
      journalFolder: ["",  [Validators.required]],
      solId: ["",  [Validators.required]],
      terminalId: ["",  [Validators.required]],
    });
  }

  createATMConfig() {
    this.atmConfigService.createATMConfig(this.statusForm.value).pipe(takeUntil(this.subject)).subscribe(res => {
      if(res.statusCode == 201){
        this.snackbar.showNotification(res.message, "snackbar-success")
      }else {
        throw new URIError(res.message);
      }

      this.dialogRef.close();
     
    }, err =>{
      throw new UserError(err.message)
    })
  }

  fetchCountries(){
    this.atmConfigService.fecthCountries().pipe(takeUntil(this.subject)).subscribe(res => {
      console.log("Countries", res)

      this.countries = res;
    })
  }
}
