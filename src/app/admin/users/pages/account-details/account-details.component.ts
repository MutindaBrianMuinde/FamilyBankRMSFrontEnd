import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { UserService } from 'src/app/data/services/user.service';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';

export interface UserProfile { id: number; name: string; email: string; username: string; role: string; subsidiary: string; status: "Active" | "Locked"; }

export interface Subsidiary { id: number; name: string; code: string; short: string; status: "Active" | "Inactive"; }
export interface ReconRecord { id: number; date: string; type: string; amount: number; status: "Matched" | "Unmatched" | "Pending"; }

const DUMMY_SUBSIDIARIES: Subsidiary[] = [
  { id: 1, name: "Kenya", code: "055", short: "KE", status: "Active" },
  { id: 2, name: "Uganda", code: "056", short: "UG", status: "Active" },
  { id: 3, name: "Tanzania", code: "057", short: "TZ", status: "Active" },
  { id: 4, name: "Rwanda", code: "058", short: "RW", status: "Active" },
  { id: 5, name: "South Africa", code: "059", short: "ZA", status: "Active" },
  { id: 6, name: "Ethiopia", code: "060", short: "ET", status: "Inactive" },
  { id: 7, name: "Ghana", code: "061", short: "GH", status: "Active" },
  { id: 8, name: "Nigeria", code: "062", short: "NG", status: "Active" },
  { id: 9, name: "Mozambique", code: "063", short: "MZ", status: "Inactive" },
  { id: 10, name: "Cameroon", code: "064", short: "CM", status: "Active" },
  { id: 11, name: "Senegal", code: "065", short: "SN", status: "Active" },
  { id: 12, name: "Côte d'Ivoire", code: "066", short: "CI", status: "Inactive" },
  { id: 13, name: "Angola", code: "067", short: "AO", status: "Active" },
  { id: 14, name: "Zambia", code: "068", short: "ZM", status: "Active" },
  { id: 15, name: "Zimbabwe", code: "069", short: "ZW", status: "Active" },
  { id: 16, name: "Botswana", code: "070", short: "BW", status: "Inactive" },
];

const DUMMY_RECONS: ReconRecord[] = [
  { id: 1, date: "2025-01-15", type: "Daily", amount: 45000, status: "Matched" },
  { id: 2, date: "2025-01-16", type: "Weekly", amount: 120000, status: "Unmatched" },
  { id: 3, date: "2025-01-17", type: "Daily", amount: 33200, status: "Pending" },
  { id: 4, date: "2025-01-18", type: "Monthly", amount: 580000, status: "Matched" },
  { id: 5, date: "2025-01-19", type: "Daily", amount: 12800, status: "Matched" },
  { id: 6, date: "2025-01-20", type: "Weekly", amount: 95400, status: "Pending" },
];

@Component({
  selector: 'app-account-details',
  templateUrl: './account-details.component.html',
  styleUrls: ['./account-details.component.scss'],
  standalone: false
})
export class AccountDetailsComponent {
  user!: UserProfile;
  subsidiary: Subsidiary[] = [];
  rightColumnFields: ({ label: string; value: string; clickable?: undefined; onClick?: undefined; } | { label: string; value: string; clickable: boolean; onClick: any; })[];
  leftColumnFields: { label: string; value: string; }[];

  constructor(
    private route: ActivatedRoute,
    private userService: UserService
  ) {}

  ngOnInit(): void {
    const userId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadUser(userId);
  }

  loadUser(id: number): void {
    this.userService.getUserDetails(id).subscribe({
      next: (res) => {
        const apiUser = res.user ?? res; // depends on backend response
        this.user = this.mapToUserProfile(apiUser);
        this.buildFields();
      },
      error: () => console.error('Failed to load user')
    });
  }

  buildFields(): void {
  this.leftColumnFields = [
    { label: 'Email', value: this.user.email },
    { label: 'Username', value: this.user.username }
  ];

  this.rightColumnFields = [
    { label: 'Role', value: this.user.role },
    {
      label: 'Subsidiary',
      value: this.user.subsidiary,
      clickable: true,
      onClick: this.onSubsidiaryClick.bind(this)
    }
  ];
}


  tabs: ViewTab[] = [
    {
      label: 'Subsidiaries', icon: 'business.svg', data: DUMMY_SUBSIDIARIES, columns: [
        { label: 'ID', field: 'id' },
        { label: 'Name', field: 'name' },
        { label: 'Code', field: 'code' },
        { label: 'Short', field: 'short' },
        { label: 'Status', field: 'status', type: 'badge' },
      ], actions: [
        { label: 'View', icon: 'visibility.svg', onClick: (row) => console.log('View', row) },
        { label: 'Edit', icon: 'edit.svg', onClick: (row) => console.log('Edit', row) },
      ]
    },
    {
      label: 'Recons', icon: 'sync.svg', data: DUMMY_RECONS, columns: [
        { label: 'ID', field: 'id' },
        { label: 'Date', field: 'date' },
        { label: 'Type', field: 'type' },
        { label: 'Amount', field: 'amount' },
        { label: 'Status', field: 'status', type: 'badge' },
      ], actions: [
        { label: 'View', icon: 'visibility.svg', onClick: (row) => console.log('View', row) }
      ]
    }
  ];

  onBack() { console.log('Go back'); }
  onEditProfile() { console.log('Edit profile'); }
  onSubsidiaryClick() { console.log('Subsidiary clicked'); }

private mapToUserProfile(apiUser: any): UserProfile {
  return {
    id: apiUser.id,
    name: `${apiUser.firstName} ${apiUser.lastName}`,
    email: apiUser.email,
    username: apiUser.username,
    role: apiUser.roles?.[0]?.name?.replace('ROLE_', '') ?? 'N/A',
    subsidiary: 'N/A', // backend not providing this yet
    status: apiUser.status === 'Active' ? 'Active' : 'Locked'
  };
}
}

