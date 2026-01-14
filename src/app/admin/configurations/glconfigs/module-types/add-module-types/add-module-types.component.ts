import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject, Observable } from "rxjs";
import { debounceTime, distinctUntilChanged, map, startWith, takeUntil } from "rxjs/operators";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatSnackBar } from "@angular/material/snack-bar";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";

@Component({
  selector: "app-add-module-types",
  standalone: false,
  templateUrl: "./add-module-types.component.html",
  styleUrls: ["./add-module-types.component.scss"],
})
export class AddModuleTypesComponent implements OnInit, OnDestroy {
  moduleForm!: FormGroup;

  mode: "create" | "edit" | "view" = "create";
  isViewMode = false;
  moduleTypeId!: number;

  subsidiaries: any[] = [];
  filteredSubsidiaries!: Observable<any[]>;

  loading = false;
  destroy$ = new Subject<void>();

  processTypes = ["SETTLEMENT", "RECONCILIATION"];
  reconTypes = ["MOBILE", "NOSTROS", "CARDS", "IMTS", "ATM", "CONTROLLED"];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.createForm();
    this.setupMode();
    this.loadSubsidiaries();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupMode(): void {
    const url = this.router.url;
    const id = this.route.snapshot.paramMap.get("id");

    if (url.includes("/edit/")) {
      this.mode = "edit";
      this.moduleTypeId = +id!;
      this.fetchModuleType();
    }

    if (url.includes("/view/")) {
      this.mode = "view";
      this.isViewMode = true;
      this.moduleTypeId = +id!;
      this.fetchModuleType();
    }
  }

  private createForm(): void {
    this.moduleForm = this.fb.group({
      moduleName: ["", Validators.required],
      processType: ["", Validators.required],
      reconType: ["", Validators.required],
      subsidiaryId: [null, Validators.required],
      subsidiarySearch: ["", Validators.required],
      isThirdPartyCombinedFiles: [false],
      isCoreCombinedFiles: [false],
      hasManyToManyMatching: [false],
      glNumberMatchWithStatementAccount: [false],
      varianceCheck: [false],
      hasSourceBalance: [false],
      hasDestBalance: [false],
      autoPosting: [false],
      postingFile: [false],
      status: [true],
    });
  }

  private fetchModuleType(): void {
    this.configService
      .getAllModuleTypes(0, 1000, 'id', 'asc')
      .subscribe({
        next: (res: any) => {
          const modules = res.result?.data || [];

          const moduleType = modules.find(
            (m: any) => m.id === this.moduleTypeId
          );

          if (!moduleType) return;

          // 1️⃣ Patch core fields
          this.moduleForm.patchValue({
            moduleName: moduleType.moduleName,
            processType: moduleType.processType,
            reconType: moduleType.reconType,
            subsidiaryId: moduleType.subsidiaryId,
            isThirdPartyCombinedFiles: moduleType.isThirdPartyCombinedFiles,
            isCoreCombinedFiles: moduleType.isCoreCombinedFiles,
            hasManyToManyMatching: moduleType.hasManyToManyMatching,
            glNumberMatchWithStatementAccount: moduleType.glNumberMatchWithStatementAccount,
            varianceCheck: moduleType.varianceCheck,
            hasSourceBalance: moduleType.hasSourceBalance,
            hasDestBalance: moduleType.hasDestBalance,
            autoPosting: moduleType.autoPosting,
            postingFile: moduleType.postingFile,
            status: moduleType.status
          });

          // 2️⃣ IMPORTANT: show subsidiary name in input
          this.moduleForm.patchValue({
            subsidiarySearch: moduleType.subsidiaryName
          });

          // 3️⃣ Disable form if view mode
          if (this.isViewMode) {
            this.moduleForm.disable();
          }
        },
        error: () => {
          this.snackBar.open('Failed to load module type', 'Close', {
            duration: 3000,
          });
        },
      });
  }

  loadSubsidiaries(): void {
    this.configService.getAllSubsidiaries(0, 1000, "subsidiaryName", "asc")
      .subscribe((res: any) => {
        this.subsidiaries = res.result?.data || [];
        this.setupAutocomplete();
      });
  }

  setupAutocomplete(): void {
    this.filteredSubsidiaries = this.moduleForm
      .get("subsidiarySearch")!
      .valueChanges.pipe(
        startWith(""),
        debounceTime(300),
        distinctUntilChanged(),
        map(value =>
          this.subsidiaries.filter(s =>
            s.name.toLowerCase().includes(value.toLowerCase())
          )
        )
      );
  }

  onSubsidiarySelected(event: any): void {
    this.moduleForm.patchValue({
      subsidiaryId: event.option.value.id,
      subsidiarySearch: event.option.value.name
    });
  }

  onSubmit(): void {
    if (this.moduleForm.invalid) return;

    const payload = this.moduleForm.getRawValue();
    this.loading = true;

    const request =
      this.mode === "edit"
        ? this.configService.updateModuleType(this.moduleTypeId, payload)
        : this.configService.createModule(payload);

    request.subscribe({
      next: () => {
        this.snackBar.open("Saved successfully", "Close", { duration: 2000 });
        this.router.navigate(["/admin/configurations/module-types"]);
      },
      error: () => {
        this.snackBar.open("Save failed", "Close", { duration: 3000 });
        this.loading = false;
      },
    });
  }

    onCancel(): void {
      if (this.moduleForm.dirty || this.moduleForm.dirty) {
      console.log("Form is dirty, showing confirmation dialog.");
        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
          disableClose: true,
          width: "520px",
  
          maxWidth: "90vw",
          panelClass: "app-confirm-dialog",
          data: {
            title: "Unsaved Changes",
            message:
              "You have unsaved changes. If you leave now, your changes will be lost.",
            confirmText: "Leave",
            cancelText: "Stay",
          },
        });
  
        dialogRef.afterClosed().subscribe((confirmed) => {
          if (confirmed) {
            this.router.navigate(["/admin/configurations/module-types"]);
          }
        });
      } else {
        this.router.navigate(["/admin/configurations/module-types"]);
      }
    }
}
