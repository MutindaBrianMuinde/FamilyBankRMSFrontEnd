import { Component } from '@angular/core';
import { FormGroup, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { Subject, finalize, takeUntil } from 'rxjs';

export enum ScheduleType {
  EMAIL = "EMAIL",
  SFTP = "SFTP",
  API = "API",
  LOCAL = "LOCAL",
  DATABASE = "DATABASE",

}

export interface FileSource {
  id?: number;
  scheduleType?: "EMAIL" | "SFTP" | "API" | "DATABASE" | string;
  sourceType?: string;
  reconFileConfigName?: string;
  localPath?: string;
  remotePath?: string;
  hostname?: string;
  port?: number;
  username: string;
  password?: string;
  apiKey?: string;
  query?: string;
  status: boolean;
  reconFileConfigId: number;
  databaseType?: string;
  databaseName?: string;
  collectionName?: string;
  authDatabase?: string;
  clientId?: string;
  clientSecret?: string;
  emailAccountType?: string;
}

@Component({
  selector: 'app-add-scheduler',
  standalone: false,
  templateUrl: './add-scheduler.component.html',
  styleUrl: './add-scheduler.component.sass',
})
export class AddSchedulerComponent {
  mainForm: FormGroup;
  scheduleTypes = Object.values(ScheduleType);
  sourceLocations: any[] = [];
  showApiConfiguration = false;
  isLoading = false;
  loadingFileSources = false;
  selectedFileSource: FileSource | null = null;
  fileSources: FileSource[] = [];
  filteredFileSources: FileSource[] = [];
  fileSourceSearchTerm = '';
  isEditMode = false;
  schedulerId: number | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private fb: UntypedFormBuilder,
    private router: Router,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
  ) {
  }

  ngOnInit(): void {
    this.initForm();

    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.isEditMode = true;
        this.schedulerId = +id;

        this.loadFileSources(() => {
          this.loadSchedulerById(this.schedulerId!);
        });
      } else {
        this.loadFileSources();
      }
    });
  }

  initForm(): void {
    this.mainForm = this.fb.group({
      scheduleType: ['', Validators.required],
      sourceLocationId: [null, Validators.required],
      inputTime: [''],
      frequency: ['DAILY', Validators.required],
      customRegex: ['']
    });
  }

  loadSchedulerById(id: number): void {
    this.isLoading = true;

    this.configService.getSchedulerConfigById(id).subscribe({
      next: (res: any) => {
        const data = res.result || res;

        console.log('Edit data:', data);
        console.log('File sources:', this.fileSources.find(s => s.id === data.sourceLocationId));
        this.mainForm.patchValue({
          scheduleType: data.scheduleType,
          sourceLocationId: data.sourceLocationId,
          inputTime: data.inputTime,
          frequency: data.frequency,
          customRegex: data.customRegex,
        }, { emitEvent: false });
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(err.error?.message || 'Failed to load scheduler');
      }
    });
  }

  loadFileSources(callback?: (searchTerm?: string) => void, searchTerm: string = ''): void {
    this.loadingFileSources = true;
    this.fileSourceSearchTerm = searchTerm.trim();

    const params = {
      page: 0,
      size: 1000,
      direction: 'asc',
      sortBy: 'id',
      searchValue: this.fileSourceSearchTerm
    };

    this.configService.searchAllFileSources(params).pipe(
      finalize(() => this.loadingFileSources = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        const rawData = (res.result?.data || res.data || res) || [];

        this.fileSources = rawData.map((item: any) => ({
          ...item,
          id: Number(item.id),
          reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
          reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
          scheduleType: item.scheduleType ?? "N/A",
          status: item.status ?? false,
        }));

        this.filteredFileSources = this.filterFileSources(this.fileSources, this.fileSourceSearchTerm);

        if (callback) callback();
      }
    });
  }

  onFileSourceSearch(searchTerm: string): void {
    this.loadFileSources(undefined, searchTerm);
  }

  private filterFileSources(sources: FileSource[], searchTerm: string): FileSource[] {
    const term = searchTerm.toLowerCase();

    if (!term) {
      return [...sources];
    }

    return sources.filter((source) => {
      const label = `${source.sourceType ?? ''} ${source.reconFileConfigName ?? ''} ${source.id ?? ''}`.toLowerCase();
      return label.includes(term);
    });
  }

  onFileSourceChange(reconFileId: number): void {
    this.selectedFileSource = this.filteredFileSources.find(c => c.id === reconFileId) || null;
  }

  onscheduleTypeChange(): void {
    const scheduleType = this.mainForm.get('scheduleType')?.value;
    this.showApiConfiguration = scheduleType === ScheduleType.API;
  }

  onSubmit(): void {
    console.log('FORM VALUE:', this.mainForm.value);
    console.log('VALID:', this.mainForm.valid);
    console.log('scheduleType errors:', this.mainForm.get('scheduleType')?.errors);
    console.log('sourceLocationId errors:', this.mainForm.get('sourceLocationId')?.errors);
    console.log('frequency errors:', this.mainForm.get('frequency')?.errors);
    console.log('inputTime errors:', this.mainForm.get('inputTime')?.errors);
    if (this.mainForm.invalid) {
      this.mainForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;

    const payload = {
      ...this.mainForm.value,
      enabled: true
    };

    const request$ = this.isEditMode
      ? this.configService.updateSchedulerConfig(this.schedulerId!, payload)
      : this.configService.createSchedulerConfig(payload);

    request$.subscribe({
      next: () => {
        this.notificationService.alertSuccess(
          this.isEditMode
            ? "Scheduler updated successfully"
            : "Scheduler created successfully"
        );

        this.router.navigate(['/admin/configurations/upload-management/scheduler']);
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Operation failed"
        );
      }
    });
  }

  onCancel(): void {
    if (this.mainForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",
        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message: "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.router.navigate(["/admin/configurations/upload-management/scheduler"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/upload-management/scheduler"]);
    }
  }
}
