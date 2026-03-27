import { Component } from '@angular/core';
import { FormGroup, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { NotificationService } from 'src/app/data/services/notification.service';

export enum ScheduleType {
  EMAIL = "EMAIL",
  SFTP = "SFTP",
  API = "API",
  LOCAL = "LOCAL",
  DATABASE = "DATABASE",

}

export interface FileSource {
  id?: number;
  scheduleType: "EMAIL" | "SFTP" | "API" | "DATABASE";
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
  isLoading = true;
  fileSources: FileSource[] = [];
  filteredFileSources: FileSource[] = [];



  constructor(
    private fb: UntypedFormBuilder,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
  ) {
  }

  ngOnInit(): void {
    this.mainForm = this.fb.group({
      scheduleType: ['', Validators.required],
      sourceLocationId: [null, Validators.required],
      inputTime: [''],
      frequency: ['DAILY', Validators.required],
      customRegex: ['']
    });
    this.loadFileSources();
  }

  loadFileSources(): void {
    this.isLoading = true;

    this.configService.getAllFileSourcesForDropdown().subscribe({
      next: (res: any) => {
        const rawData = res.result?.data || [];

        this.fileSources = rawData.map((item: any) => ({
          ...item,
          reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
          reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
          scheduleType: item.scheduleType ?? "N/A",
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

  onscheduleTypeChange(): void {
    const scheduleType = this.mainForm.get('scheduleType')?.value;
    if (!scheduleType) return;

    this.showApiConfiguration = scheduleType === scheduleType.API;
    Object.keys(this.mainForm.controls).forEach(key => {
      if (!['scheduleType', 'sourceLocationId', 'inputTime', 'frequency', 'customRegex'].includes(key)) {
        this.mainForm.removeControl(key);
      }
    });
    if (scheduleType === scheduleType.SFTP) {
      ['localPath', 'remotePath', 'hostname', 'port', 'username', 'password'].forEach(field => {
        this.mainForm.addControl(field, this.fb.control(''));
      });
    } else if (scheduleType === scheduleType.DATABASE) {
      ['hostname', 'port', 'username', 'password', 'databaseType', 'databaseName', 'authDatabase', 'query'].forEach(field => {
        this.mainForm.addControl(field, this.fb.control(''));
      });
    } else if (scheduleType === scheduleType.EMAIL) {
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

    const payload = {
      ...this.mainForm.value,
      enabled: true
    };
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
