import { Component, Inject, OnInit } from '@angular/core';
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from '@angular/material/legacy-dialog';
import { RolesComponent } from '../roles/roles.component';

@Component({
    selector: 'app-delete-role',
    templateUrl: './delete-role.component.html',
    styleUrls: ['./delete-role.component.sass'],
    standalone: false
})
export class DeleteRoleComponent implements OnInit {

  constructor(public dialogRef: MatDialogRef<RolesComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,) { }

  ngOnInit(): void {
  }

  onClick(){
    this.dialogRef.close();
  }

}
