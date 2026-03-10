import { Component } from '@angular/core';
import { FormGroup, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { NotificationService } from 'src/app/data/services/notification.service';

export enum SourceType {
  EMAIL = "EMAIL",
  SFTP = "SFTP",
  API = "API",
  DATABASE = "DATABASE",
}

interface FileSource {
  id?: number;
  sourceType: "EMAIL" | "SFTP" | "API" | "DATABASE";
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
  sourceTypes = Object.values(SourceType);
  sourceLocations: any[] = [];
  showApiConfiguration = false;
  isLoading = true;
  fileSources: FileSource[] = [];
  filteredFileSources: FileSource[] = [];

  isOpen = false;
  selectedTime = '';
  timeList: string[] = [];

  constructor(
    private fb: UntypedFormBuilder,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
  ) {
    this.generateTimes();
  }

  ngOnInit(): void {
    this.mainForm = this.fb.group({
      sourceType: ['', Validators.required],
      sourceLocationId: [null, Validators.required],
      cronExpression: ['', Validators.required],
      inputTime: [''],
      frequency: ['DAILY', Validators.required],
      customRegex: ['']
    });
    this.loadFileSources();
  }

  loadFileSources(): void {
    this.isLoading = true;

    this.configService.getAllFileSources().subscribe({
      next: (res: any) => {
        const rawData = res.result?.data || [];

        this.fileSources = rawData.map((item: any) => ({
          ...item,
          reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
          reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
          sourceType: item.sourceType ?? "N/A",
          status:
            item.status === true || item.status === false ? item.status : false,
        }));

        this.filteredFileSources = [...this.fileSources];
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Failed to load file sources"
        );
      },
    });
  }

  toggleDropdown() {
    this.isOpen = !this.isOpen;
  }

  selectTime(t: string) {
    this.selectedTime = t;
    this.mainForm.get('inputTime')?.setValue(t);
    this.isOpen = false;
  }

  generateTimes() {
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m += 30) {
        const hh = h.toString().padStart(2, '0');
        const mm = m.toString().padStart(2, '0');
        this.timeList.push(`${hh}:${mm}`);
      }
    }
  }

  onSourceTypeChange(): void {
    const sourceType = this.mainForm.get('sourceType')?.value;
    if (!sourceType) return;

    this.showApiConfiguration = sourceType === SourceType.API;
    Object.keys(this.mainForm.controls).forEach(key => {
      if (!['sourceType', 'sourceLocationId', 'cronExpression', 'inputTime', 'frequency', 'customRegex'].includes(key)) {
        this.mainForm.removeControl(key);
      }
    });
    if (sourceType === SourceType.SFTP) {
      ['localPath', 'remotePath', 'hostname', 'port', 'username', 'password'].forEach(field => {
        this.mainForm.addControl(field, this.fb.control(''));
      });
    } else if (sourceType === SourceType.DATABASE) {
      ['hostname', 'port', 'username', 'password', 'databaseType', 'databaseName', 'authDatabase', 'query'].forEach(field => {
        this.mainForm.addControl(field, this.fb.control(''));
      });
    } else if (sourceType === SourceType.EMAIL) {
      ['hostname', 'port', 'username', 'password', 'localPath'].forEach(field => {
        this.mainForm.addControl(field, this.fb.control(''));
      });
    }
  }
  onSubmit(): void {
    this.isLoading = true;

    if (this.mainForm.invalid) {
      this.mainForm.markAllAsTouched();
      return;
    }

    const payload = this.mainForm.value;
    this.configService.createSchedulerConfig(payload).subscribe({
      next: () => {
        this.router.navigate(['/admin/configurations/file-scheduler']);
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Failed to add file upload scheduler"
        );
      },
    });
  }

  onCancel(): void {
    this.router.navigate(['/admin/configurations/file-scheduler']);
  }
}
