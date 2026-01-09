import {
  Component,
  EventEmitter,
  Inject,
  Input,
  OnInit,
  Output,
  TemplateRef,
} from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";

export interface ActionButton {
  label: string;
  type?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  handler?: () => void;
}

@Component({
  selector: "app-maker-checker",
  standalone: false,
  templateUrl: "./maker-checker.component.html",
  styleUrl: "./maker-checker.component.sass",
})
export class MakerCheckerComponent {
  title: string;
  subtitle?: string;
  actions: ActionButton[] = [];
  contentTemplate?: TemplateRef<any>;
  loading: boolean = false;

  glName!: string;
  glNumber!: string;
  statementAccountNumber!: string;
  moduleTypeName!: string;
  currencyName!: string;
  status!: string;

  decision: "APPROVE" | "REJECT" | null = null;
  reason = "";

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<MakerCheckerComponent>
  ) {
    this.title = data?.title || "Maker-Checker";
    this.subtitle = data?.subtitle;
    this.actions = data?.actions || [];
    this.contentTemplate = data?.contentTemplate;
    this.loading = data?.loading || false;

    this.glName = data?.glName;
    this.glNumber = data?.glNumber;
    this.statementAccountNumber = data?.statementAccountNumber;
    this.moduleTypeName = data?.moduleTypeName;
    this.currencyName = data?.currencyName;
    this.status = data?.status;
  }

  onAction(action: ActionButton) {
    if (action.handler) {
      action.handler();
    }
  }

  onClose() {
    this.dialogRef.close();
  }

  setDecision(value: "APPROVE" | "REJECT") {
    this.decision = this.decision === value ? null : value;
  }

  onApprove() {
    if (this.decision === "REJECT" && !this.reason) return;

    this.loading = true;

    this.onAction({
      label: this.decision!,
    });
  }
}
