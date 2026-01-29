import { Component, ViewChild } from "@angular/core";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";
import { ManualReconInitPayload } from "../manual-triggers/manual-triggers.component";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { MatTableDataSource } from "@angular/material/table";
import { NotificationService } from "src/app/data/services/notification.service";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { Router } from "@angular/router";
import { TransactionsLookupComponent } from "../transactions-lookup/transactions-lookup.component";
import { ServiceService } from "../../services/service.service";
import { finalize, map, Observable, startWith, Subject, takeUntil } from "rxjs";
import { MatSnackBar } from "@angular/material/snack-bar";
import { FormControl, FormGroup, Validators } from "@angular/forms";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

@Component({
  selector: "app-initiate-recon",
  standalone: false,
  templateUrl: "./initiate-recon.component.html",
  styleUrl: "./initiate-recon.component.sass",
})
export class InitiateReconComponent {
  glAccounts: any[] = [];
  filteredGLAccounts: any[] = [];
  model: ManualReconInitPayload = {
    moduleTypeId: 0,
    transactionIds: [],
    transactions: "",
    reason: "",
    action: "MATCH",
  };

  transactions: any[] = [];
  glSearch: string = "";

  filteredModuleTypes!: Observable<LookupItem[]>;
  moduleTypeId: number;
  moduleTypes: LookupItem[] = [];
  loadingModuleTypes = false;
  private destroy$ = new Subject<void>();
  step1Form: FormGroup;

  loading = false;
  totalElements: number = 0;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
    private router: Router,
    private dialog: MatDialog,
    private reconService: ServiceService,
    private configservice: ConfigshandlerService,
    private snackBar: MatSnackBar,
  ) {
  }

  ngOnInit(): void {
    this.step1Form = new FormGroup({
      moduleTypeSearch: new FormControl('', Validators.required),
      moduleTypeId: new FormControl(null),
      transactionDate: new FormControl(null, Validators.required)
    });

    // Check if we have state from transaction lookup
    const state = history.state;

    // First, load module types
    this.loadModuleTypes(state);

    // Connect autocomplete filtering
    this.filteredModuleTypes = this.step1Form.get('moduleTypeSearch')!.valueChanges.pipe(
      startWith(''),
      map(value => this._filterModuleTypes(value))
    );

    // Restore other fields
    if (state) {
      if (state.pairs && Array.isArray(state.pairs) && state.pairs.length > 0) {
        this.model.transactionIds = [];
        const displayStrings: string[] = [];
        state.pairs.forEach(pair => {
          this.model.transactionIds.push(pair.leftTransactionId);
          this.model.transactionIds.push(pair.rightTransactionId);
          displayStrings.push(`${pair.leftTransactionId}-${pair.rightTransactionId}`);
        });
        this.model.transactions = displayStrings.join(', ');
      }

      if (state.transactionDate) {
        this.step1Form.patchValue({ transactionDate: new Date(state.transactionDate) });
      }

      if (state.status) {
        const statusMap: Record<string, "MATCH" | "UNMATCH"> = {
          Exception: "MATCH",
          Match: "UNMATCH"
        };
        this.model.action = statusMap[state.status] ?? "MATCH";
      }
    }
  }

  private loadModuleTypes(state?: any): void {
  this.loadingModuleTypes = true;
  this.configservice.getAllModuleTypes(0, 1000, 'id', 'asc').pipe(
    finalize(() => this.loadingModuleTypes = false),
    takeUntil(this.destroy$)
  ).subscribe({
    next: (response) => {
      const data = response.result?.data || response;
      this.moduleTypes = Array.isArray(data) ? data.map((item: any) => ({
        id: item.id,
        name: item.moduleName || item.name
      })) : [];

      let moduleToRestore = null;

      if (state?.moduleTypeId) {
        moduleToRestore = this.moduleTypes.find(m => m.id === state.moduleTypeId);
      } else {
        // Load from draft if no state
        const draft = this.reconService.getDraft();
        if (draft?.id) {
          moduleToRestore = this.moduleTypes.find(m => m.id === draft.id);
        }
      }

      if (moduleToRestore) {
        // Important: Set the entire object for autocomplete, not just the name string
        this.step1Form.patchValue({
          moduleTypeId: moduleToRestore.id,
          moduleTypeSearch: moduleToRestore  // <-- Pass the entire object, not just the name
        });
      }

      // Refresh the autocomplete observable with the current value
      this.filteredModuleTypes = this.step1Form.get('moduleTypeSearch')!.valueChanges.pipe(
        startWith(this.step1Form.get('moduleTypeSearch')!.value || ''),  // <-- Start with current value
        map(value => this._filterModuleTypes(value))
      );
    },
    error: (error) => {
      console.error('Error loading module types:', error);
      this.snackBar.open('Failed to load module types', 'Close', { duration: 2000 });
    }
  });
}

  manualMatch(): void {
    // if (!this.isValid()) return;

    if (this.model.transactionIds.length === 0) {
      this.notificationService.alertError('No transactions selected');
      return;
    }
    const transactionPairs = [];
    for (let i = 0; i < this.model.transactionIds.length; i += 2) {
      transactionPairs.push({
        leftTransactionId: this.model.transactionIds[i],
        rightTransactionId: this.model.transactionIds[i + 1],
      });
    }

    const payload = {
      transactionPairs,
      reason: this.model.reason || 'Manual match',
      manualMatchAction: this.model.action,
    };

    this.loading = true;
    this.reconService.manualMatch(payload).subscribe({
      next: (res) => {
        this.notificationService.alertSuccess('Transactions matched successfully');
        this.loading = false;
        this.reconService.clearDraft();
        this.close();

        // Clear selections after success
        this.model.transactions = '';
        this.model.transactionIds = [];
        this.model.reason = '';
        this.model.moduleTypeId = 0;
      },
      error: (err) => {
        const errorMsg = err.error?.message || 'Failed to match transactions';
        this.notificationService.alertError(errorMsg);
        this.loading = false;
      },
    });
  }

  close(): void {
    this.router.navigate(["users/manual-triggers"]);
  }

  transactionLookup() {
    const moduleTypeId = this.step1Form.value.moduleTypeId;
    const transactionDate: Date = this.step1Form.value.transactionDate;

    if (!moduleTypeId) {
      this.snackBar.open('Please select a module type', 'Close', { duration: 2000 });
      return;
    }
    if (!transactionDate) {
      this.snackBar.open('Please select a transaction date', 'Close', { duration: 2000 });
      return;
    }

    const selectedModule = this.moduleTypes.find(m => m.id === moduleTypeId);
  if (selectedModule) {
    this.reconService.saveDraft(selectedModule);
  }

    const formattedDate = transactionDate.toISOString().split('T')[0];

    // Map action for API
    const actionMap: Record<string, string> = {
      MATCH: 'Exception',
      UNMATCH: 'Match',
    };
    const status = actionMap[this.model.action] || 'Exception';

    this.router.navigate(['users/transactions-lookup'], {
      queryParams: {
        moduleTypeId,
        transactionDate: formattedDate,
        selectedIds: this.model.transactionIds.join(','),
        status
      }
    });
  }

  private _filterModuleTypes(value: string | LookupItem): LookupItem[] {
  // If value is an object (LookupItem), extract the name
  const filterValue = typeof value === 'string' 
    ? value.toLowerCase() 
    : (value?.name || '').toLowerCase();
  
  return this.moduleTypes.filter(m => m.name.toLowerCase().includes(filterValue));
}

  onModuleTypeSelected(event: any): void {
    const moduleType = event.option.value as LookupItem;
    this.step1Form.patchValue({
      moduleTypeId: moduleType.id,
      moduleTypeSearch: this.displayModuleType(moduleType)
    });
  }
  displayModuleType = (item: LookupItem): string => {
    return item?.name || '';
  }
}