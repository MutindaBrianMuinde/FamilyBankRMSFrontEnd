import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray, FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, finalize } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { ConfigshandlerService, Columns  } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';



export enum AmountOperation {
  DIVIDE = 'DIVIDE',
  SUBTRACT = 'SUBTRACT',
  ADD = 'ADD',
  MULTIPLY = 'MULTIPLY',
}

export enum SourceType {
  SOURCE = 'SOURCE',
  THIRD_PARTY = 'THIRD_PARTY',
}

interface EngineContextPayload {
  moduleTypeId: number;
  sourceType?: string;
  columnName?: string;
  operation?: AmountOperation;
  operationValue?: number;
  active: boolean;
  description?: string;
  engageValueStreaming: boolean;
  engageMultiPairerResolution: boolean;
  isControlledGl: boolean;
}

interface ModuleTypeLookup {
  id: number;
  moduleName: string;
}

@Component({
  selector: 'app-add-engine-context',
  standalone: false,
  templateUrl: './add-engine-context.component.html',
  styleUrl: './add-engine-context.component.scss',
})
export class AddEngineContextComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  engineContextForm!: FormGroup;
  // Enums exposed to template
  amountOperationsList: AmountOperation[] = Object.values(AmountOperation);

  sourceTypes = [
    { value: 'SOURCE', label: 'CORE' },
    { value: 'DESTINATION', label: 'THIRD PARTY' },
  ];

  moduleTypes: ModuleTypeLookup[] = [];
  selectedModule: ModuleTypeLookup | null = null;
  amountColumns: Columns[] = [];

  loading = false;
  loadingModuleTypes = false;
  loadingColumns = false;

  mode: 'create' | 'edit' = 'create';
  private engineContextId: number | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private configservice: ConfigshandlerService,
    private notificationService: NotificationService,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.createForm();
    this.loadModuleTypes();
    this.loadAmountColumns();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): void {
    this.engineContextForm = this.fb.group({
      moduleTypeId: [null, Validators.required],
      amountOperations: this.fb.array([]),
      active: [true],
      engageValueStreaming: [false],
      engageMultiPairerResolution: [false],
      isControlledGl: [false]
    });
  }

  get amountOperations(): FormArray {
    return this.engineContextForm.get('amountOperations') as FormArray;
  }

  addAmountOperation(): void {
    const operationGroup = this.fb.group({
      sourceType: [''],
      columnName: [''],
      operation: [''],
      operationValue: [null],
      description: ['']
    });
    this.amountOperations.push(operationGroup);
  }

  removeAmountOperation(index: number): void {
    this.amountOperations.removeAt(index);
  }

  private loadModuleTypes(searchTerm?: string): void {
    this.loadingModuleTypes = true;

    const params = {
      page: 0,
      size: 1000,
      direction: 'asc',
      sortBy: 'moduleName',
      keyword: searchTerm ? searchTerm : ''
    };

    this.configservice
      .searchAllModuleTypes(params)
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res?.data || []).filter((m: any) => (m.status === true || m.status === undefined) && m.processType === 'RECONCILIATION')
            .map((m: any) => ({
              id: m.id,
              moduleName: m.moduleName,
            }));
            
          // ✅ After module types load, fetch edit data
          const url = this.router.url;
          const idParam = this.route.snapshot.paramMap.get('id');

          if (url.includes('/edit/')) {
            this.mode = 'edit';
            this.engineContextId = +idParam!;
            this.fetchEngineContext();
          }
        },
        error: () => {
          this.notificationService.alertError('Failed to load module types');
        },
      });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.moduleTypes.find(m => m.id === moduleId) || null;
  }

  private loadAmountColumns(): void {
    this.loadingColumns = true;
    this.configservice
      .getAmountColumns()
      .pipe(
        finalize(() => (this.loadingColumns = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (columns: Columns[]) => {
          this.amountColumns = columns;
        },
        error: () => {
          this.notificationService.alertError('Failed to load amount columns');
        },
      });
  }

  private fetchEngineContext(): void {
    if (!this.engineContextId) return;
    this.loading = true;

    this.configservice
      .getEngineContextById(this.engineContextId)
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (data: any) => {
          this.populateForm(data);
        },
        error: () => {
          this.notificationService.alertError('Failed to load engine context');
        },
      });
  }

  // private populateForm(data: any): void {
  //   const module = this.moduleTypes.find(
  //     m => m.moduleName === data.moduleTypeName
  //   );

  //   const column = this.amountColumns.find(
  //     c => c.columnKey.toLowerCase() === data.columnName?.toLowerCase()
  //   );

  //   this.engineContextForm.patchValue({
  //     moduleTypeId: module ? module.id : null,
  //     sourceType: data.sourceType,
  //     columnName: column ? column.columnKey : null,
  //     operation: data.operation,
  //     operationValue: data.operationValue,
  //     active: data.active ?? true,
  //     description: data.description || '',
  //     engageValueStreaming: data.engageValueStreaming ?? false,
  //     engageMultiPairerResolution: data.engageMultiPairerResolution ?? false,
  //     isControlledGl: data.isControlledGl ?? false
  //   });
  // }

private populateForm(data: any): void {

  const module = this.moduleTypes.find(
    m => m.moduleName === data.moduleTypeName
  );

  this.engineContextForm.patchValue({
    moduleTypeId: module ? module.id : null,
    active: data.active ?? true,
    engageValueStreaming: data.engageValueStreaming ?? false,
    engageMultiPairerResolution:
      data.engageMultiPairerResolution ?? false,
    isControlledGl: data.isControlledGl ?? false
  });

  this.amountOperations.clear();

  if (
    data.amountOperations &&
    Array.isArray(data.amountOperations) &&
    data.amountOperations.length > 0
  ) {

    data.amountOperations.forEach((item: any) => {

      const column = this.amountColumns.find(
        c =>
          c.columnKey.toLowerCase() ===
          item.columnName?.toLowerCase()
      );

      this.amountOperations.push(
        this.fb.group({

          sourceType: [
            item.sourceType || ''
          ],

          columnName: [
            column ? column.columnKey : null
          ],

          operation: [
            item.operation || ''
          ],

          operationValue: [
            item.operationValue || null
          ],

          description: [
            item.description || ''
          ]

        })
      );

    });

  }

  else if (
    data.sourceType ||
    data.columnName ||
    data.operation ||
    data.operationValue
  ) {

    const column = this.amountColumns.find(
      c =>
        c.columnKey.toLowerCase() ===
        data.columnName?.toLowerCase()
    );

    this.amountOperations.push(
      this.fb.group({

        sourceType: [
          data.sourceType || ''
        ],

        columnName: [
          column ? column.columnKey : null
        ],

        operation: [
          data.operation || ''
        ],

        operationValue: [
          data.operationValue || null
        ],

        description: [
          data.description || ''
        ]

      })
    );

  }

}

  onSubmit(): void {
    if (this.engineContextForm.invalid) {
      this.engineContextForm.markAllAsTouched();
      this.notificationService.alertError('Please complete all required fields');
      return;
    }

    this.loading = true;

    const formValue = this.engineContextForm.value;

    const payload: any = {
      moduleTypeId: formValue.moduleTypeId,
      active: formValue.active ?? true,
      engageValueStreaming: formValue.engageValueStreaming ?? false,
      engageMultiPairerResolution: formValue.engageMultiPairerResolution ?? false,
      isControlledGl: formValue.isControlledGl ?? false,
    };

    payload.amountOperations = formValue.amountOperations || [];

    const apiCall = this.mode === 'edit' ? this.configservice.updateEngineContext(this.engineContextId!, payload)
    : this.configservice.createEngineContext(payload);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        const message = this.mode === 'edit' ? 'Engine Context updated successfully!' : 'Engine Context created successfully!';
        this.notificationService.alertSuccess(message);
        this.router.navigate(['/users/engine-context']);
      },
      error: (error: any) => {
        this.loading = false;
        const errorMessage =
          error?.error?.message || error?.message || 'Failed to save Engine Context';
        this.notificationService.alertError(errorMessage);
      },
    });
  }

  onCancel(): void {
    if (this.engineContextForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: '520px',
        maxWidth: '90vw',
        panelClass: 'app-confirm-dialog',
        data: {
          title: 'Unsaved Changes',
          message:
            'You have unsaved changes. If you leave now, your changes will be lost.',
          confirmText: 'Leave',
          cancelText: 'Stay',
        },
      });

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.router.navigate(['/users/engine-context']);
        }
      });
    } else {
      this.router.navigate(['/users/engine-context']);
    }
  }
}