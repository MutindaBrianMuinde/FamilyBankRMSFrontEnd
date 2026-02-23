import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, finalize } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';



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
  sourceType: string;
  columnName: string;
  operation: AmountOperation;
  operationValue: number;
  active: boolean;
  description: string;
  engageValueStreaming: boolean;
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
export class AddEngineContextComponent  implements OnInit, OnDestroy {

  engineContextForm!: FormGroup;


   // Enums exposed to template
  amountOperations: AmountOperation[] = Object.values(AmountOperation);

  sourceTypes = [
    { value: 'SOURCE', label: 'Core' },
    { value: 'THIRD_PARTY', label: 'Third Party' },
  ];


  moduleTypes: ModuleTypeLookup[] = [];
  amountColumns: string[] = [];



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
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.createForm();
    this.loadModuleTypes();
    this.loadAmountColumns();

    const url = this.router.url;
    const idParam = this.route.snapshot.paramMap.get('id');

    if (url.includes('/edit/')) {
      this.mode = 'edit';
      this.engineContextId = +idParam!;
      this.fetchEngineContext();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

private createForm(): void {
    this.engineContextForm = this.fb.group({
      moduleTypeId: [null, Validators.required],
      sourceType: ['', Validators.required],
      columnName: ['', Validators.required],
      operation: ['', Validators.required],
      operationValue: [null, [Validators.required, Validators.min(0)]],
      active: [true],
      description: [''],
      engageValueStreaming: [false],
    });
  }


  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.configservice
      .getAllModuleTypes(0, 1000, 'id', 'asc')
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (data: any[]) => {
          this.moduleTypes = data
            .filter((m: any) => m.status === true || m.status === undefined)
            .map((m: any) => ({
              id: m.id,
              moduleName: m.moduleName,
            }));
        },
        error: () => {
          this.snackBar.open('Failed to load module types', 'Close', { duration: 2000 });
        },
      });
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
        next: (columns: string[]) => {
          this.amountColumns = columns;
        },
        error: () => {
          this.snackBar.open('Failed to load amount columns', 'Close', { duration: 2000 });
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
          this.snackBar.open('Failed to load engine context', 'Close', { duration: 3000 });
        },
      });
  }



   private populateForm(data: any): void {
    this.engineContextForm.patchValue({
      moduleTypeId: data.moduleTypeId,
      sourceType: data.sourceType,
      columnName: data.columnName,
      operation: data.operation,
      operationValue: data.operationValue,
      active: data.active ?? true,
      description: data.description || '',
      engageValueStreaming: data.engageValueStreaming ?? false,
    });
  }


}
