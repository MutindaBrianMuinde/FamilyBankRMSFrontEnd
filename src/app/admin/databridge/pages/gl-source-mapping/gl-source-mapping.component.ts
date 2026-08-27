import { Component, OnInit, OnDestroy } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { DatabridgeService, GlSourceMapping } from '../../databridge.service';
import { AddGlMappingDialogComponent } from '../../dialogs/add-gl-mapping-dialog/add-gl-mapping-dialog.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

@Component({
  standalone: false,
  selector: 'app-gl-source-mapping',
  templateUrl: './gl-source-mapping.component.html',
  styleUrls: ['./gl-source-mapping.component.scss'],
})
export class GlSourceMappingComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isLoading = false;
  mappings: GlSourceMapping[] = [];
  filteredMappings: GlSourceMapping[] = [];
  searchTerm = '';

  constructor(
    private svc: DatabridgeService,
    private dialog: MatDialog,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void { this.loadMappings(); }
  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  loadMappings(): void {
    this.isLoading = true;
    this.svc.getMappings().pipe(takeUntil(this.destroy$)).subscribe({
      next: (m) => { this.mappings = m; this.applyFilter(); this.isLoading = false; },
      error: () => { this.toast.alertError('Failed to load mappings'); this.isLoading = false; },
    });
  }

  applyFilter(): void {
    if (!this.searchTerm.trim()) { this.filteredMappings = [...this.mappings]; return; }
    const t = this.searchTerm.toLowerCase();
    this.filteredMappings = this.mappings.filter(m =>
      m.glName.toLowerCase().includes(t) ||
      m.stubName.toLowerCase().includes(t) ||
      (m.fileConfigName ?? '').toLowerCase().includes(t)
    );
  }

  openDialog(mapping?: GlSourceMapping): void {
    const ref = this.dialog.open(AddGlMappingDialogComponent, {
      width: '680px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'app-databridge-dialog',
      disableClose: true,
      data: { mapping: mapping ?? null, mode: mapping ? 'edit' : 'add' },
    });

    ref.afterClosed().subscribe((result: Partial<GlSourceMapping> | null) => {
      if (!result) return;
      this.svc.createMapping(result).pipe(takeUntil(this.destroy$)).subscribe({
        next: () => { this.toast.alertSuccess('Mapping created'); this.loadMappings(); },
        error: () => this.toast.alertError('Failed to create mapping'),
      });
    });
  }

  onDelete(mapping: GlSourceMapping): void {
    if (!confirm(`Remove mapping for "${mapping.glName}"?`)) return;
    this.svc.deleteMapping(mapping.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => { this.toast.alertSuccess('Mapping removed'); this.loadMappings(); },
      error: () => this.toast.alertError('Failed to delete mapping'),
    });
  }

  getStubIcon(type: string): string {
    const map: Record<string, string> = { DATABASE: 'storage', SFTP: 'folder_open', EMAIL: 'mail_outline', API: 'api' };
    return map[type] ?? 'device_hub';
  }

  getStubColor(type: string): string {
    const map: Record<string, string> = { DATABASE: '#2A5CAA', SFTP: '#00A5E4', EMAIL: '#6C48C0', API: '#0F9B6E' };
    return map[type] ?? '#888';
  }
}
