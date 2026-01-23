import { Component, Inject } from "@angular/core";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Observable } from "rxjs";

type ActionType = "ADD" | "UPDATE" | "VIEW" | "ACTIVATE" | "DEACTIVATE";

interface CurrencyDialogData {
  actionType: ActionType;
  data?: any;
}

@Component({
  selector: "app-add-currency",
  templateUrl: "./add-currency.component.html",
  styleUrls: ["./add-currency.component.scss"],
  standalone: false,
})
export class AddCurrencyComponent {
  currencyName: string = "";
  status: boolean = true;
  loading: boolean = false;
  actionType!: ActionType;

  constructor(
    private dialogRef: MatDialogRef<AddCurrencyComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
    @Inject(MAT_DIALOG_DATA) public dialogData: CurrencyDialogData,
  ) {}

  ngOnInit(): void {
    this.actionType = this.dialogData.actionType;

    if (this.dialogData.data) {
      this.currencyName = this.dialogData.data.currencyName;
      this.status = this.dialogData.data.status;
    }
  }

  get dialogTitle(): string {
    switch (this.actionType) {
      case "ADD":
        return "Add Currency";
      case "UPDATE":
        return "Update Currency";
      case "VIEW":
        return "View Currency";
      case "ACTIVATE":
        return "Activate Currency";
      case "DEACTIVATE":
        return "Deactivate Currency";
      default:
        return "Currency";
    }
  }

  get isViewMode(): boolean {
    return this.actionType === "VIEW";
  }

  onSubmit() {
    if (this.isViewMode) return;

    this.loading = true;
    const currencyData = {
      currencyName: this.currencyName,
      status: this.status,
    };
    let request$: Observable<any>;

    switch (this.actionType) {
      case "ADD":
        request$ = this.configservice.createCurrency(currencyData);
        break;

      case "UPDATE":
      case "ACTIVATE":
      case "DEACTIVATE":
        // For UPDATE/ACTIVATE/DEACTIVATE, call update with ID in URL
        const updatedData = {
          ...currencyData,
          status: this.actionType === "DEACTIVATE" ? false : this.status,
        };
        request$ = this.configservice.updateCurrency(
          this.dialogData.data.id,
          updatedData,
        );
        break;

      default:
        this.loading = false;
        return;
    }

    request$.subscribe({
      next: () => {
        this.notificationService.alertSuccess(
          `${this.dialogTitle} successful!`,
        );
        this.dialogRef.close("success");
      },
      error: (err) => {
        this.loading = false;
        this.notificationService.alertError(
          `${this.dialogTitle} failed: ${err.message}`,
        );
      },
      complete: () => {
        this.loading = false;
      },
    });
  }

  onClose() {
    this.dialogRef.close();
  }
}
