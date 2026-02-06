import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, finalize } from "rxjs/operators";
import { NotificationService } from "src/app/data/services/notification.service";
import { MatSnackBar } from "@angular/material/snack-bar";
import { ConfigshandlerService } from "../../glconfigs/services/configshandler.service";
import { ReconService } from "../../recon-status/recon.service";

@Component({
  standalone: false,
  selector: 'app-exceptions',
 templateUrl: './exceptions.component.html',
  styleUrl: './exceptions.component.scss'
})
export class FileConfigsOnboardExceptionsComponent implements OnInit, OnDestroy {
  configForm: FormGroup;
  selectedFile: File | null = null;
  private destroy$ = new Subject<void>();
  isLoading = true;
  isTestSubmitted = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private notificationService: NotificationService,
    private exceptionshandler: ReconService,
    private snackBar: MatSnackBar
  ) {
    this.configForm = this.createForm();
  }

  ngOnInit(): void {
    // Load necessary data and initialize values
    this.loadFileConfigurations();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  createForm(): FormGroup {
    return this.fb.group({
      moduleTypeId: [null, Validators.required],
      glMaintenanceId: [null, Validators.required],
      file: [null, Validators.required], // Placeholder for the file input
      saveToDb: [true], // Default to true for background submission
    });
  }

  onFileSelected(event: any): void {
    this.selectedFile = event.target.files[0] || null;
  }

  testSubmit(): void {
    this.isTestSubmitted = true;
    const formData = new FormData();
    formData.append("file", this.selectedFile as Blob); // Cast for TypeScript
    formData.append("moduleTypeId", this.configForm.value.moduleTypeId);
    formData.append("glMaintenanceId", this.configForm.value.glMaintenanceId);
    formData.append("saveToDb", "false"); // Set as false for testing
    
    // Make the service call for testing
    this.exceptionshandler.uploadFileConfigurations(formData).subscribe(
      response => {
        this.snackBar.open("Test submitted successfully!", "Close", { duration: 3000 });
      },
      error => {
        this.snackBar.open("Test submission failed!", "Close", { duration: 3000 });
      }
    );
  }

  onSubmit(): void {
    const formData = new FormData();
    formData.append("file", this.selectedFile as Blob);
    formData.append("moduleTypeId", this.configForm.value.moduleTypeId);
    formData.append("glMaintenanceId", this.configForm.value.glMaintenanceId);
    formData.append("saveToDb", "true"); // Final submission with true
    
    this.exceptionshandler.uploadFileConfigurations(formData).subscribe(
      response => {
        this.snackBar.open("File configurations submitted successfully!", "Close", { duration: 3000 });
      },
      error => {
        this.snackBar.open("Submission failed!", "Close", { duration: 3000 });
      }
    );
  }

  loadFileConfigurations(): void {
    // Add logic to load file configurations data
    this.isLoading = false; // Example, set to false when data is loaded
  }

  onCancel(): void {
    this.router.navigate(['/admin/configurations/file-configs']);
  }
}