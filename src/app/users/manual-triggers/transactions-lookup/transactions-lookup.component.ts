import { Component, EventEmitter, OnInit, Output } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { ServiceService } from "../../services/service.service";

@Component({
  selector: "app-transactions-lookup",
  standalone: false,
  templateUrl: "./transactions-lookup.component.html",
  styleUrl: "./transactions-lookup.component.scss",
})
export class TransactionsLookupComponent implements OnInit {
  isLoading = false;
  isMatchMode = false;

  pageSize = 20;
  pageSizeOptions = [20, 50, 100];
  sourcePageIndex = 0;
  destinationPageIndex = 0;

  selectedSource: any = null;
  selectedDestination: any = null;

  viewedTransaction: any = null;

  detailFields: { key: string; label: string }[] = [
    { key: 'id', label: 'ID' },
    { key: 'rrn', label: 'RRN' },
    { key: 'tranType', label: 'Type' },
    { key: 'amount', label: 'Amount' },
    { key: 'tranParticular', label: 'Particulars' },
    { key: 'tranDate', label: 'Date' },
    { key: 'valueDate', label: 'Value Date' },
    { key: 'currency', label: 'Currency' },
    { key: 'debitCredit', label: 'Debit / Credit' },
    { key: 'accountNumber', label: 'Account Number' },
    { key: 'narration', label: 'Narration' },
    { key: 'reference', label: 'Reference' },
    { key: 'status', label: 'Status' },
  ];

  sources: any[] = [];
  destinations: any[] = [];
  filteredSources: any[] = [];
  filteredDestinations: any[] = [];
  pagedSources: any[] = [];
  pagedDestinations: any[] = [];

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

          this.sources = pairs.map((p: any) => ({
            ...p.left,
            selected: false
          }));

          this.destinations = pairs.map((p: any) => ({
            ...p.right,
            selected: false
          }));

          this.resetFilteredTransactions();
          this.isLoading = false;
        },
        error: () => this.isLoading = false
      });
    } else {
      // Fallback: existing getTransactions logic for MATCH/Exception
      this.reconService.getTransactions(date, moduleId, status, 'SOURCE').subscribe({
        next: (res) => {
          this.sources = res.entity.content.map((tx: any) => ({
            id: tx.id,
            rrn: tx.rrn,
            tranType: tx.tranType,
            tranParticular: tx.tranParticular,
            amount: tx.tranAmount,
            selected: false
          }));

          this.reconService.getTransactions(date, moduleId, status, 'DESTINATION').subscribe({
            next: (res2) => {
              this.destinations = res2.entity.content.map((tx: any) => ({
                id: tx.id,
                rrn: tx.rrn,
                tranType: tx.tranType,
                tranParticular: tx.tranParticular,
                amount: tx.tranAmount,
                selected: false
              }));

              this.resetFilteredTransactions();
              this.isLoading = false;
            },
            error: () => this.isLoading = false
          });
        },
        error: () => this.isLoading = false
      });
    }
  }


  private resetFilteredTransactions(): void {
    this.filteredSources = [...this.sources];
    this.filteredDestinations = [...this.destinations];
    this.sourcePageIndex = 0;
    this.destinationPageIndex = 0;
    this.updatePagedTransactions();
  }

  applyFilter(value?: string): void {
    const raw = (value ?? this.searchText ?? '')
      .toLowerCase()
      .trim();

    const [srcTerm, dstTerm] = raw
      .split(',')
      .map(v => v?.trim());

    this.filteredSources = srcTerm
      ? this.sources.filter(tx => this.matches(tx, srcTerm))
      : [...this.sources];

    this.filteredDestinations = dstTerm
      ? this.destinations.filter(tx => this.matches(tx, dstTerm))
      : [...this.destinations];

    this.sourcePageIndex = 0;
    this.destinationPageIndex = 0;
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
      const source = type === 'source' ? tx : null;
      const destination = type === 'destination' ? tx : null;
      const isChecked = !!tx?.selected;

      if (source) source.selected = isChecked;
      if (destination) destination.selected = isChecked;

      if (isChecked && source?.id && destination?.id) {
        this.addOrUpdatePair(source.id, destination.id);
      } else if (source?.id || destination?.id) {
        this.removePairByTransactionIds(source?.id, destination?.id);
      }

      this.selectedSource = isChecked ? source : null;
      this.selectedDestination = isChecked ? destination : null;
      return;
    }

    // If unchecking a transaction that is already part of a confirmed pair, remove that pair
    if (!tx.selected && this.isAlreadyPaired(tx.id)) {
      const pair = this.pairedTransactions.find(
        p => p.leftTransactionId === tx.id || p.rightTransactionId === tx.id
      );
      if (pair) {
        // Restore the other side so it becomes selectable again
        const otherId = pair.leftTransactionId === tx.id ? pair.rightTransactionId : pair.leftTransactionId;
        const otherTx =
          [...this.sources, ...this.destinations].find(t => t.id === otherId);
        if (otherTx) otherTx.selected = false;
      }
      this.removePairByTransactionIds(tx.id);
      return;
    }

    if (type === 'source') {
      this.selectedSource = tx.selected ? tx : null;
    } else {
      this.selectedDestination = tx.selected ? tx : null;
    }

    if (this.selectedSource && this.selectedDestination) {
      this.confirmPair();
    }
  }

  get selectionInstruction(): string {
    if (this.isMatchMode) {
      return '';
    }

    if (this.selectedSource && !this.selectedDestination) {
      return 'Source record selected. Select the corresponding destination record.';
    }

    if (this.selectedDestination && !this.selectedSource) {
      return 'Destination record selected. Select the corresponding source record.';
    }

    return '';
  }

  isSelectionDisabled(type: 'source' | 'destination', transaction: any): boolean {
    if (this.isMatchMode || !transaction) {
      return false;
    }

    // Already-paired transactions stay enabled so the user can deselect (uncheck) them
    if (this.isAlreadyPaired(transaction.id)) {
      return false;
    }

    if (type === 'source') {
      return !!this.selectedSource && this.selectedSource.id !== transaction.id;
    }

    return !!this.selectedDestination && this.selectedDestination.id !== transaction.id;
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

  updatePagedTransactions(): void {
    const sourceStart = this.sourcePageIndex * this.pageSize;
    const destinationStart = this.destinationPageIndex * this.pageSize;

    this.pagedSources = this.filteredSources.slice(sourceStart, sourceStart + this.pageSize);
    this.pagedDestinations = this.filteredDestinations.slice(destinationStart, destinationStart + this.pageSize);
  }

  changePageSize(size: number | string): void {
    this.pageSize = Number(size);
    this.sourcePageIndex = 0;
    this.destinationPageIndex = 0;
    this.updatePagedTransactions();
  }

  prevPage(type: 'source' | 'destination'): void {
    if (type === 'source' && this.sourcePageIndex > 0) {
      this.sourcePageIndex--;
    }

    if (type === 'destination' && this.destinationPageIndex > 0) {
      this.destinationPageIndex--;
    }

    this.updatePagedTransactions();
  }

  nextPage(type: 'source' | 'destination'): void {
    if (type === 'source' && this.sourcePageIndex < this.sourceTotalPages - 1) {
      this.sourcePageIndex++;
    }

    if (type === 'destination' && this.destinationPageIndex < this.destinationTotalPages - 1) {
      this.destinationPageIndex++;
    }

    this.updatePagedTransactions();
  }

  get sourceTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredSources.length / this.pageSize));
  }

  get destinationTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredDestinations.length / this.pageSize));
  }

  get sourcePageStart(): number {
    return this.filteredSources.length === 0 ? 0 : this.sourcePageIndex * this.pageSize + 1;
  }

  get sourcePageEnd(): number {
    const end = (this.sourcePageIndex + 1) * this.pageSize;
    return Math.min(end, this.filteredSources.length);
  }

  get destinationPageStart(): number {
    return this.filteredDestinations.length === 0 ? 0 : this.destinationPageIndex * this.pageSize + 1;
  }

  get destinationPageEnd(): number {
    const end = (this.destinationPageIndex + 1) * this.pageSize;
    return Math.min(end, this.filteredDestinations.length);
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

  resetPairState() {
    this.selectedSource = null;
    this.selectedDestination = null;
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
    this.applyFilter();
  }

  openDetail(tx: any): void {
    this.viewedTransaction = tx;
  }

  closeDetail(): void {
    this.viewedTransaction = null;
  }
}
