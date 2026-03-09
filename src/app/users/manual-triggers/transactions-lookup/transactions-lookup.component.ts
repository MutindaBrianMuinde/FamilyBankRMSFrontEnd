import {
  Component,
  EventEmitter,
  Inject,
  Input,
  OnInit,
  Output,
} from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { ActivatedRoute, Router } from "@angular/router";
import { ServiceService } from "../../services/service.service";

interface UiTransaction {
  rrn: string;
  tranType: string;
  tranParticular: string;
  amount: number;
  selected: boolean;
}

@Component({
  selector: "app-transactions-lookup",
  standalone: false,
  templateUrl: "./transactions-lookup.component.html",
  styleUrl: "./transactions-lookup.component.scss",
})
export class TransactionsLookupComponent implements OnInit {
  filteredTransactions: any[] = [];
  pagedTransactions: any[] = [];
  isLoading = false;
  isMatchMode = false;

  pageSize = 3;
  pageIndex = 0;
  totalPages: number = 0;

  selectAllCore = false;
  selectAllThirdparty = false;
  selected = false;

  selectedSource: any = null;
  selectedDestination: any = null;
  pairPopupVisible = false;
  disableAll = false;

  sources: any[] = [];
  destinations: any[] = [];

  allSources: any[] = [];
  allDestinations: any[] = [];

  searchText: string = '';
  @Output() search = new EventEmitter<string>();

  constructor(private router: Router, private reconService: ServiceService, private route: ActivatedRoute,) { }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const moduleTypeId = +params['moduleTypeId'] || null;
      const transactionDate = params['transactionDate'] || null;
      const status = params['status'] || 'Exception';
      this.isMatchMode = status === 'Match';
      if (!moduleTypeId || !transactionDate) {
        console.warn('ModuleTypeId or transactionDate not provided');
        return;
      }

      this.fetchTransactions(moduleTypeId, transactionDate, status);
    });
  }

  isMeaningful(tx: any): boolean {
    if (!tx) return false;

    return Boolean(
      tx.rrn ||
      tx.tranParticular ||
      tx.tranType && tx.tranType !== 'N/A' ||
      (tx.amount && tx.amount !== 0)
    );
  }

 fetchTransactions(moduleId: number, date: string, status: string) {
  this.isLoading = true;

  // Check if UNMATCH action
  if (status === 'Match') { // assuming UNMATCH is mapped to 'Match'
    this.reconService.getTransactionPairs(0, 200).subscribe({
      next: (res) => {
        const pairs = res.entity.content;

        this.sources = pairs.map(p => ({
          ...p.left,
          selected: false
        }));

        this.destinations = pairs.map(p => ({
          ...p.right,
          selected: false
        }));

        this.filteredTransactions = this.mergeTransactionsForUI();
        this.calculatePagination();
        this.updatePagedTransactions();
        this.isLoading = false;
      },
      error: () => this.isLoading = false
    });
  } else {
    // Fallback: existing getTransactions logic for MATCH/Exception
    this.reconService.getTransactions(date, moduleId, status, 'SOURCE').subscribe({
      next: (res) => {
        this.sources = res.entity.content.map(tx => ({
          id: tx.id,
          rrn: tx.rrn,
          tranType: tx.tranType,
          tranParticular: tx.tranParticular,
          amount: tx.tranAmount,
          selected: false
        }));

        this.reconService.getTransactions(date, moduleId, status, 'DESTINATION').subscribe({
          next: (res2) => {
            this.destinations = res2.entity.content.map(tx => ({
              id: tx.id,
              rrn: tx.rrn,
              tranType: tx.tranType,
              tranParticular: tx.tranParticular,
              amount: tx.tranAmount,
              selected: false
            }));

            this.filteredTransactions = this.mergeTransactionsForUI();
            this.calculatePagination();
            this.updatePagedTransactions();
            this.isLoading = false;
          },
          error: () => this.isLoading = false
        });
      },
      error: () => this.isLoading = false
    });
  }
}


  mergeTransactionsForUI() {
  const rows = [];
  const max = Math.max(this.sources.length, this.destinations.length);

  for (let i = 0; i < max; i++) {
    rows.push({
      core: this.sources[i] || null,
      thirdparty: this.destinations[i] || null
    });
  }

  return rows;
}

  applyFilter(value?: string): void {
    const raw = (value ?? this.searchText ?? '')
      .toLowerCase()
      .trim();

    const [srcTerm, dstTerm] = raw
      .split(',')
      .map(v => v?.trim());

    this.sources = srcTerm
      ? this.allSources.filter(tx => this.matches(tx, srcTerm))
      : [...this.allSources];

    this.destinations = dstTerm
      ? this.allDestinations.filter(tx => this.matches(tx, dstTerm))
      : [...this.allDestinations];

    this.filteredTransactions = this.mergeTransactionsForUI();

    this.pageIndex = 0;
    this.calculatePagination();
    this.updatePagedTransactions();
  }


  private normalize(value: any): string {
    return String(value ?? '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  private matches(tx: any, term?: string): boolean {
    if (!tx || !term) return false;

    const t = this.normalize(term);

    return (
      this.normalize(tx.rrn).includes(t) ||
      this.normalize(tx.tranType).includes(t) ||
      this.normalize(tx.tranParticular).includes(t) ||
      String(tx.amount).includes(t)
    );
  }

  onTransactionCheck(tx: any, type: 'source' | 'destination') {
    if (this.isMatchMode) {
      const source = tx?.core;
      const destination = tx?.thirdparty;
      const isChecked = type === 'source' ? !!source?.selected : !!destination?.selected;

      if (source) source.selected = isChecked;
      if (destination) destination.selected = isChecked;

      if (isChecked && source?.id && destination?.id) {
        this.addOrUpdatePair(source.id, destination.id);
      } else if (source?.id || destination?.id) {
        this.removePairByTransactionIds(source?.id, destination?.id);
      }

      this.selectedSource = isChecked ? source : null;
      this.selectedDestination = isChecked ? destination : null;
      this.pairPopupVisible = false;
      this.disableAll = false;
      return;
    }

    if (this.disableAll) return;

    if (type === 'source') {
      this.selectedSource = tx.core.selected ? tx.core : null;
    } else {
      this.selectedDestination = tx.thirdparty.selected ? tx.thirdparty : null;
    }

    if (this.selectedSource && this.selectedDestination) {
      this.pairPopupVisible = true;
      this.disableAll = true;
    }
  }

  private addOrUpdatePair(leftId: number, rightId: number): void {
    this.removePairByTransactionIds(leftId, rightId);
    this.pairedTransactions.push({
      leftTransactionId: leftId,
      rightTransactionId: rightId
    });
  }

  private removePairByTransactionIds(leftId?: number, rightId?: number): void {
    this.pairedTransactions = this.pairedTransactions.filter(
      p =>
        (leftId == null || (p.leftTransactionId !== leftId && p.rightTransactionId !== leftId)) &&
        (rightId == null || (p.leftTransactionId !== rightId && p.rightTransactionId !== rightId))
    );
  }

  calculatePagination() {
    this.totalPages = Math.ceil(
      this.filteredTransactions.length / this.pageSize,
    );
  }

  updatePagedTransactions() {
    const start = this.pageIndex * this.pageSize;
    const end = start + this.pageSize;
    this.pagedTransactions = this.filteredTransactions.slice(start, end);
  }

  prevPage() {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.updatePagedTransactions();
    }
  }

  nextPage() {
    if (this.pageIndex < this.totalPages - 1) {
      this.pageIndex++;
      this.updatePagedTransactions();
    }
  }

  get pageStart() {
    return this.filteredTransactions.length === 0
      ? 0
      : this.pageIndex * this.pageSize + 1;
  }

  get pageEnd() {
    const end = (this.pageIndex + 1) * this.pageSize;
    return end > this.filteredTransactions.length
      ? this.filteredTransactions.length
      : end;
  }

  selectTransactions() {
    if (this.pairedTransactions.length === 0) return;

    const moduleTypeId = +this.route.snapshot.queryParams['moduleTypeId'];
    const transactionDate = this.route.snapshot.queryParams['transactionDate'];
    const status = this.route.snapshot.queryParams['status'];

    // Example: navigate with state
    this.router.navigate(
      ['users/initiate-recon'],
      {
        state: {
          pairs: this.pairedTransactions,
          moduleTypeId,
          transactionDate,
          status
        }
      }
    );
  }

  confirmPair() {
    console.log("Pair confirmed:", this.selectedSource, this.selectedDestination);
    if (!this.selectedSource || !this.selectedDestination) return;

    const pair = {
      leftTransactionId: this.selectedSource.id,
      rightTransactionId: this.selectedDestination.id
    };

    this.pairedTransactions.push(pair);

    console.log('Paired:', pair);

    // lock these two so they can’t be reused
    this.selectedSource.selected = true;
    this.selectedDestination.selected = true;

    this.resetPairState();
  }

  cancelPair() {
    // Uncheck the selected transactions
    if (this.selectedSource) this.selectedSource.selected = false;
    if (this.selectedDestination) this.selectedDestination.selected = false;
    this.resetPairState();
  }

  resetPairState() {
    this.selectedSource = null;
    this.selectedDestination = null;
    this.disableAll = false;
    this.pairPopupVisible = false;
  }


  onSelectRow(tx: any): void {
    // this.dialogRef.close({
    //   data: {
    //     selectedTransactionIds: [tx.id],
    //     selectedTransactions: [tx],
    //   },
    // });
  }

  goBack() {
    this.router.navigate(["users/initiate-recon"]);
  }
  isAlreadyPaired(id: number): boolean {
    return this.pairedTransactions.some(
      p => p.leftTransactionId === id || p.rightTransactionId === id
    );
  }

  pairedTransactions: {
    leftTransactionId: number;
    rightTransactionId: number;
  }[] = [];

  clearSearch() {
    this.searchText = '';
    this.search.emit('');
    this.applyFilter();
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.applyFilter();
  }
}
