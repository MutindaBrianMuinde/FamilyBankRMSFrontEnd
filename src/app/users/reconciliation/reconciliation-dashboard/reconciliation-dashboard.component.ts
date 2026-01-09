import { Component } from "@angular/core";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { SnackbarService } from "src/app/shared/services/snackbar.service";

interface Card {
  title: string;
  count: number;
  icon: string;
}

export enum ReconType {
  MOBILE = "MOBILE",
  NOSTROS = "NOSTROS",
  CARDS = "CARDS",
  IMTS = "IMTS",
  ATM = "ATM",
  CONTROLLED = "CONTROLLED",
}

@Component({
  selector: "app-reconciliation-dashboard",
  standalone: false,
  templateUrl: "./reconciliation-dashboard.component.html",
  styleUrl: "./reconciliation-dashboard.component.scss",
})
export class ReconciliationDashboardComponent {
  isLoading: boolean = true;
  isReconInitiating: boolean = false;

  reconTypes: ReconType[] = Object.values(ReconType);
  ReconType = ReconType;

  actions = [
    {
      label: "View",
      icon: "visibility",
      // onClick: (row: any) => this.viewsubsidiary(row),
    },
  ];

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  selectedReconType: string = "Mobile";
  filteredModuleTypes: string[] = [];
  moduleTypes: String[] = [];
  selectedDate: string = "";
  selectedModuleType = "";

  // Tabs
  activeTab: string = "Records";
  tabs: string[] = [];

  // Table data
  displayedColumns: { label: string; field: string }[] = [];

  tabColumns: { [key: string]: string[] } = {
    Records: [
      "rrn",
      "reconDate",
      "reconType",
      "amount",
      "source",
      "destination",
      "status",
      "action",
    ],
    Exceptions: [
      "select",
      "rrn",
      "amount",
      "valueDate",
      "transParticular",
      "status",
      "exceptionReason",
      "aging",
      "action",
    ],
    Matches: [
      "rrn",
      "amount",
      "valueDate",
      "sourceSystem",
      "destinationSystem",
      "matchDate",
      "status",
      "action",
    ],
    Reversal: [
      "rrn",
      "amount",
      "reversalDate",
      "reversalType",
      "originalTransaction",
      "status",
      "action",
    ],
    "Pending Transactions": [
      "rrn",
      "amount",
      "initiationTime",
      "pendingReason",
      "aging",
      "source",
      "action",
    ],
    "Verified Transactions": [
      "rrn",
      "amount",
      "verificationDate",
      "verifiedBy",
      "verificationStatus",
      "source",
      "action",
    ],
  };

  cardList: Card[] = [
    { title: "Total Transactions", count: 11191, icon: "accounts_icon.svg" },
    { title: "Matched", count: 10342, icon: "accounts_icon.svg" },
    { title: "Exceptions", count: 621, icon: "accounts_icon.svg" },
    { title: "Manual Matches", count: 228, icon: "accounts_icon.svg" },
  ];

  columnLabelMap: { [key: string]: string } = {
    rrn: "RRN",
    reconDate: "Recon Date",
    reconType: "Recon Type",
    amount: "Amount",
    source: "Source",
    destination: "Destination",
    status: "Status",
    action: "Action",
    select: "Select",
    valueDate: "Value Date",
    transParticular: "Transaction Particular",
    exceptionReason: "Exception Reason",
    aging: "Aging",
    sourceSystem: "Source System",
    destinationSystem: "Destination System",
    matchDate: "Match Date",
    reversalDate: "Reversal Date",
    reversalType: "Reversal Type",
    originalTransaction: "Original Transaction",
    initiationTime: "Initiation Time",
    pendingReason: "Pending Reason",
    verificationDate: "Verification Date",
    verifiedBy: "Verified By",
    verificationStatus: "Verification Status",
  };

  private readonly moduleCards: Record<string, Card[]> = {
    default: [
      { title: "Total Transactions", count: 11191, icon: "accounts_icon.svg" },
      { title: "Matched", count: 10342, icon: "accounts_icon.svg" },
      { title: "Exceptions", count: 621, icon: "accounts_icon.svg" },
      { title: "Manual Matches", count: 228, icon: "accounts_icon.svg" },
    ],
    Airtime: [
      { title: "Total Transactions", count: 0, icon: "accounts_icon.svg" },
      { title: "Matched", count: 0, icon: "accounts_icon.svg" },
      { title: "Exceptions", count: 0, icon: "accounts_icon.svg" },
      { title: "Manual Validation", count: 0, icon: "accounts_icon.svg" },
      { title: "Manual Verification", count: 0, icon: "accounts_icon.svg" },
      { title: "Reimbursed", count: 0, icon: "accounts_icon.svg" },
      { title: "Auto Reversal", count: 0, icon: "accounts_icon.svg" },
      { title: "Spillovers", count: 0, icon: "accounts_icon.svg" },
      { title: "Posting File", count: 0, icon: "accounts_icon.svg" },
    ],
    B2W: [
      { title: "Total Transactions", count: 0, icon: "accounts_icon.svg" },
      { title: "Matched", count: 0, icon: "accounts_icon.svg" },
      { title: "Exceptions", count: 0, icon: "accounts_icon.svg" },
      { title: "Manual Validation", count: 0, icon: "accounts_icon.svg" },
      { title: "Manual Verification", count: 0, icon: "accounts_icon.svg" },
      { title: "Charges", count: 0, icon: "accounts_icon.svg" },
      { title: "Auto Reversal", count: 0, icon: "accounts_icon.svg" },
      { title: "Other Transactions", count: 0, icon: "accounts_icon.svg" },
      { title: "Incomplete", count: 0, icon: "accounts_icon.svg" },
      { title: "Third-Party Spillovers", count: 0, icon: "accounts_icon.svg" },
    ],
    B2C_IMT: [
      { title: "Total Transactions", count: 0, icon: "accounts_icon.svg" },
      { title: "Matched", count: 0, icon: "accounts_icon.svg" },
      { title: "Exceptions", count: 0, icon: "accounts_icon.svg" },
      { title: "Web Charges", count: 0, icon: "accounts_icon.svg" },
      { title: "Finacle Charges", count: 0, icon: "accounts_icon.svg" },
      { title: "Debit", count: 0, icon: "accounts_icon.svg" },
      { title: "Auto Reversal", count: 0, icon: "accounts_icon.svg" },
      { title: "Paid In", count: 0, icon: "accounts_icon.svg" },
    ],
  };

  private readonly moduleTabs: Record<string, string[]> = {
    default: [
      "Records",
      "Exceptions",
      "Matches",
      "Reversal",
      "Pending Transactions",
      "Verified Transactions",
    ],

    Airtime: [
      "Records",
      "Matches",
      "Exceptions",
      "Verified Transactions",
      "Reversal",
      "Spillovers",
    ],

    B2W: [
      "Records",
      "Matches",
      "Exceptions",
      "Verified Transactions",
      "Charges",
      "Reversal",
      "Debit",
      "Paid In",
      "Spillovers",
    ],

    B2C_IMT: [
      "Records",
      "Matches",
      "Exceptions",
      "Verified Transactions",
      "Charges",
      "Reversal",
      "Debit",
      "Paid In",
      "Spillovers",
    ],
  };

  constructor(
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.getModules();
    this.setDefaultCards();
    this.updateColumns();
    this.setTabs("default");
  }

  onTabChange(tab: string): void {
    this.activeTab = tab;
    this.updateColumns();
  }

  updateColumns(): void {
    const fields = this.tabColumns[this.activeTab] || [];

    this.displayedColumns = fields.map((field) => ({
      field,
      label: this.columnLabelMap[field] || field,
      type: field === "select" ? "checkbox" : "text",
    }));
  }

  onReconTypeChange(value: string): void {
    this.selectedReconType = value;
  }

  /** Fetch modules */
  getModules(): void {
    this.isLoading = true;

    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res.result?.data || []).map(
            (item: any) => item.moduleName
          );
          console.log("Fetched module types:", this.moduleTypes);
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError("Failed to load module types");
          this.isLoading = false;
        },
      });
  }

  setDefaultCards(): void {
    this.cardList = this.moduleCards["default"];
  }

  setTabs(moduleType: string): void {
    this.tabs = this.moduleTabs[moduleType] || this.moduleTabs.default;
    this.activeTab = this.tabs[0]; // always reset to first tab
    this.updateColumns();
  }

  onModuleTypeChange(moduleType: string): void {
    this.selectedModuleType = moduleType;
    const cards = this.moduleCards[moduleType] || this.moduleCards.default;
    // Update tabs
    this.setTabs(moduleType);
    this.cardList = cards;
  }

  getPageTitle(): string {
    return this.selectedModuleType
      ? `${this.selectedModuleType} Recon`
      : "Reconciliation";
  }

  getTableSubtitle(): string {
    return this.activeTab || "";
  }

  getTabIcon(tab: string): string {
    const iconMap: { [key: string]: string } = {
      Records: "records.svg",
      Exceptions: "exceptions.svg",
      Matches: "matched.svg",
      Reversal: "reversals.svg",
      Charges: "transactions.svg",
      Debit: "transactions.svg",
      "Paid In": "transactions.svg",
      Manual: "transaction.svg",
      Spillovers: "transactions.svg",
      "Pending Transactions": "transaction.svg",
      "Verified Transactions": "transaction.svg",
    };
    return iconMap[tab] || "records.svg";
  }
}
