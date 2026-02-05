import { Component, Inject } from '@angular/core';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  standalone: false,
  selector: 'app-view-file-configs',
  templateUrl: './view-file-configs.component.html',
  styleUrl: './view-file-configs.component.sass'
})
export class ViewFileConfigsComponent {
 fileConfig: any;
  isLoading = true;

  constructor(
    private configService: ConfigshandlerService,
    public dialogRef: MatDialogRef<ViewFileConfigsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { id: string }
  ) {}

  ngOnInit(): void {
    this.loadFileConfig();
  }

  loadFileConfig() {
    this.isLoading = true;
    const id = Number(this.data.id);
    this.configService.getFileConfigurationById(id).subscribe({
      next: (res) => {
        this.fileConfig = res;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching file config:', err);
        this.isLoading = false;
      },
    });
  }

  close() {
    this.dialogRef.close();
  }
}
