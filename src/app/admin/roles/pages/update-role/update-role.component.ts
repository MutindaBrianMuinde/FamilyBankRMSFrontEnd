import { Component, Inject, OnInit } from "@angular/core";
import { UntypedFormBuilder, UntypedFormGroup, Validators } from "@angular/forms";
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from "@angular/material/legacy-dialog";
import { RolesComponent } from "../roles/roles.component";

@Component({
    selector: "app-update-role",
    templateUrl: "./update-role.component.html",
    styleUrls: ["./update-role.component.sass"],
    standalone: false
})
export class UpdateRoleComponent implements OnInit {
  updateRoleForm: UntypedFormGroup;

  accessRights: string[] = [
    "Set Bank Parameters",
    "Edit Bank Parameters",
    "View Bank PArameters",
    "Add Customer Configurations",
    "Edit Customer Configurations",
    "View Customer Configurations",
    "Add General Email Templates",
    "Edit General Email Templates",
    "View General Email Templates",
    "View Sent General Emails",
    "Compose Single Email",
    "Add Multi-Email Senders",
    "Create Multi-Email Templates",
    "View Multi-Email Templates",
    "View Multi-Email Sent History",
    "Compose Multi-Emails",
    "Add SMS Profile Codes",
    "Create SMS Templates",
    "View SMS Templates",
    "View SMS History",
    "View Account Settings",
  ];

  constructor(
    public dialogRef: MatDialogRef<RolesComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private fb: UntypedFormBuilder
  ) {}

  ngOnInit(): void {
    this.updateRoleForm = this.fb.group({
      role: ["", [Validators.required]],
      accessRights: ["", [Validators.required]],
    });
  }

  onClick() {
    this.dialogRef.close();
  }
}
