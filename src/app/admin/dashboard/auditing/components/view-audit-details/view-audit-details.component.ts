import { Component, computed, Inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AuditingComponent } from '../auditing/auditing.component';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-view-audit-details',
  imports: [CommonModule],
  templateUrl: './view-audit-details.component.html',
  styleUrl: './view-audit-details.component.sass'
})
export class ViewAuditDetailsComponent implements OnInit {

  auditInfo: any
  hasMetadata: boolean = false

  constructor(
    public dialogRef: MatDialogRef<AuditingComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) {

  }

  ngOnInit(): void {
    this.auditInfo = this.data.record
    const meta = this.auditInfo.metadata;
    this.hasMetadata = meta && Object.keys(meta).length > 0;

    console.log(this.hasMetadata)
  }

  selectedLog = signal<AuditLog | null>(null);
  searchTerm = signal('');
  filterCategory = signal('all');

  auditLogs: AuditLog[] = [
    {
      id: '0x83EDF9D10BDE4A508B1B566BBF60918E',
      timestamp: '2025-11-05 14:50:20',
      category: 'USER ACCOUNTS',
      event: 'UPDATE',
      status: 'SUCCESS',
      actor: 'no-reply@emtechhouse.co.ke',
      message: 'Updating user details',
      ip: '0:0:0:0:0:0:0:1',
      userAgent: 'Chrome/140.0.0.0',
      changes: {
        firstName: { from: 'Superuser', to: 'SUPERUSER' },
        lastName: { from: 'Admin', to: 'Admin' }
      }
    },
    {
      id: '0x6A49B9EE04E6426B9E3A1D9EDAD2140A',
      timestamp: '2025-11-05 12:40:28',
      category: 'AUTHENTICATION',
      event: 'LOGIN',
      status: 'SUCCESS',
      actor: 'no-reply@emtechhouse.co.ke',
      message: 'User logged in successfully',
      ip: '0:0:0:0:0:0:0:1',
      userAgent: 'Chrome/140.0.0.0',
      changes: null
    },
    {
      id: '0x70FD48BA091A46258AB060C0729133E1',
      timestamp: '2025-11-05 13:13:44',
      category: 'USER ACCOUNTS',
      event: 'READ',
      status: 'SUCCESS',
      actor: 'no-reply@emtechhouse.co.ke',
      message: 'User accounts data retrieved successfully',
      ip: '0:0:0:0:0:0:0:1',
      userAgent: 'Chrome/140.0.0.0',
      changes: null
    },
    {
      id: '0x9439ADF6AE3F4B00BAA3178285D99C47',
      timestamp: '2025-11-05 12:38:38',
      category: 'AUTHENTICATION',
      event: 'LOGOUT',
      status: 'SUCCESS',
      actor: 'no-reply@emtechhouse.co.ke',
      message: 'Login out user',
      ip: '0:0:0:0:0:0:0:1',
      userAgent: 'Chrome/140.0.0.0',
      changes: null
    }
  ];

  filteredLogs = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const category = this.filterCategory();

    return this.auditLogs.filter(log => {
      const matchesSearch = term === '' ||
        log.actor.toLowerCase().includes(term) ||
        log.message.toLowerCase().includes(term) ||
        log.id.toLowerCase().includes(term);

      const matchesCategory = category === 'all' || log.category === category;

      return matchesSearch && matchesCategory;
    });
  });

  getCategoryClass(category: string): string {
    const map: Record<string, string> = {
      'USER ACCOUNTS': 'bg-primary bg-opacity-10 text-primary border-primary border-opacity-25',
      'AUTHENTICATION': 'bg-purple bg-opacity-10 text-purple border-purple border-opacity-25',
      'SYSTEM': 'bg-secondary bg-opacity-10 text-secondary border-secondary border-opacity-25'
    };
    return map[category] || map['SYSTEM'];
  }

  getEventIcon(event: string): string {
    const map: Record<string, string> = {
      'UPDATE': 'activity',
      'LOGIN': 'person',
      'LOGOUT': 'box-arrow-right',
      'READ': 'eye'
    };
    return map[event] || 'activity';
  }

  openModal(log: AuditLog, event?: Event) {
    if (event) event.stopPropagation();
    this.selectedLog.set(log);
  }

  closeModal() {
    this.selectedLog.set(null);
  }

  objectEntries(obj: any): [string, any][] {
    return obj ? Object.entries(obj) : [];
  }


}


interface Change {
  from: string;
  to: string;
}

interface AuditLog {
  id: string;
  timestamp: string;
  category: string;
  event: string;
  status: string;
  actor: string;
  message: string;
  ip: string;
  userAgent: string;
  changes: Record<string, Change> | null;
}