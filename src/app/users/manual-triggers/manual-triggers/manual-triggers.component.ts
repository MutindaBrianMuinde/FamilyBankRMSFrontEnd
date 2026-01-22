import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';

export interface ManualReconInitPayload {
  transactions: string;
  glId: number;
  transactionIds: number[];
  reason: string;
  action: 'MATCH' | 'UNMATCH';
}

@Component({
  selector: 'app-manual-triggers',
  standalone: false,
  templateUrl: './manual-triggers.component.html',
  styleUrls: ['./manual-triggers.component.sass'], // ✅ FIX
})
export class ManualTriggersComponent implements OnInit {
  manualRequests: any[] = [];
  isLoading = false;

  columns = [
    { label: 'ID', field: 'id' },
    { label: 'GL Name', field: 'glName' },
    { label: 'GL Number', field: 'glNumber' },
    { label: 'Recon Date', field: 'reconDate', type: 'date' },
    { label: 'Action', field: 'action' },
    { label: 'Matching Type', field: 'matchingType' },
    { label: 'Variance', field: 'variance' },
    {
      label: 'Status',
      field: 'status',
      type: 'badge',
    },
  ];

  actions = [
    {
      label: 'View',
      icon: 'visibility',
    },
  ];

  constructor(
    private dialog: MatDialog,
    private router: Router, 
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    // optional: loadManualRequests()
  }

 initiateRecon() {
   this.router.navigate(['users/initiate-recon']);
  }
      refresh() {
    // this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }
}
