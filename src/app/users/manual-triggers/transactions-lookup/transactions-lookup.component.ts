import { Component, EventEmitter, OnInit, Output, ViewChild } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { ServiceService } from "../../services/service.service";
import { DynamicTablesComponent } from "src/app/shared/components/dynamic-tables/dynamic-tables.component";

@Component({
  selector: "app-transactions-lookup",
  standalone: false,
  templateUrl: "./transactions-lookup.component.html",
  styleUrl: "./transactions-lookup.component.scss",
})
export class TransactionsLookupComponent implements OnInit {
  @ViewChild('transactionsTable') transactionsTable?: DynamicTablesComponent;

  isLoading = false;
  isMatchMode = false;
  isSingleTableMode = false;

  pageSize = 20;
  pageSizeOptions = [20, 50, 100];
  pageIndex = 0;
  sourcePageIndex = 0;
  destinationPageIndex = 0;

  selectedSource: any = null;
  selectedDestination: any = null;
  singleTableSelectionInstruction = '';
  pendingSingleSelection: any = null;
  pairedSingleSelections = new Map<number, number>();
  private suppressMatchSelectionChange = false;

  viewedTransaction: any = null;

  detailFields: { key: string; label: string }[] = [
    { key: 'id', label: 'ID' },
    { key: 'source', label: 'Source' },
    { key: 'rrn', label: 'RRN' },
    { key: 'tranType', label: 'Type' },
    { key: 'tranAmount', label: 'Amount' },
    { key: 'tranParticular', label: 'Particulars' },
    { key: 'tranDate', label: 'Date' },
    { key: 'valueDate', label: 'Value Date' },
    { key: 'transactionCurrency', label: 'Currency' },
    { key: 'glName', label: 'GL Name' },
    { key: 'glNumber', label: 'GL Number' },
    { key: 'customerAccount', label: 'Account Number' },
    { key: 'refNum', label: 'Reference' },
    { key: 'status', label: 'Status' },
  ];

  sources: any[] = [];
  destinations: any[] = [];
  transactions: any[] = [];
  filteredSources: any[] = [];
  filteredDestinations: any[] = [];
  filteredTransactions: any[] = [];
  pagedSources: any[] = [];
  pagedDestinations: any[] = [];
  pagedTransactions: any[] = [];
  private pairLookup = new Map<number, number>();

  searchText: string = '';
  @Output() search = new EventEmitter<string>();
  singleTableColumns = [
    { label: 'Select', field: 'select', type: 'checkbox' },
    { label: '#', field: 'index', width: '5ch' },
    { label: 'ID', field: 'id', width: '8ch' },
    { label: 'Source', field: 'source', width: '10ch' },
    { label: 'RRN', field: 'rrn', width: '12ch' },
    { label: 'Type', field: 'tranType', width: '10ch' },
    { label: 'Amount', field: 'tranAmount', width: '10ch', formatter: (row: any) => this.formatAmount(row?.tranAmount) },
    { label: 'Particulars', field: 'tranParticular', width: '18ch' },
    { label: 'GL Name', field: 'glName', width: '14ch' },
    { label: 'Status', field: 'status', type: 'badge', width: '10ch' },
  ];
  singleTableActions = [
    {
      label: 'View',
      icon: 'visibility',
      onClick: (row: any) => this.openDetail(row),
    },
  ];

  constructor(private router: Router, private reconService: ServiceService, private route: ActivatedRoute,) { }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const moduleTypeId = +params['moduleTypeId'] || null;
      const transactionDate = params['transactionDate'] || null;
      const status = params['status'] || 'Exception';
      this.isMatchMode = status === 'Match';
      this.isSingleTableMode = status !== 'Match';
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
    this.pairLookup.clear();

    if (this.isSingleTableMode) {
      this.reconService.getTransactionsForManualMatching(date, moduleId).subscribe({
        next: (res) => {
          const content = res?.entity?.content || [];
          this.transactions = content.map((tx: any) => ({
            ...tx,
            amount: tx.tranAmount,
            selected: false
          }));
          this.resetFilteredTransactions();
          this.isLoading = false;
        },
        error: () => this.isLoading = false
      });
      return;
    }

    // Check if UNMATCH action
    if (status === 'Match') { // assuming UNMATCH is mapped to 'Match'
      this.reconService.getTransactionPairs(0, 200).subscribe({
        next: (res) => {
          const pairs = res.entity.content || [];
          this.pairLookup.clear();
          const flattenedRows: any[] = [];

          this.sources = pairs.map((p: any) => ({
            ...p.left,
            source: p.left?.source || 'SOURCE',
            amount: p.left?.tranAmount,
            selected: false
          }));

          this.destinations = pairs.map((p: any) => ({
            ...p.right,
            source: p.right?.source || 'DESTINATION',
            amount: p.right?.tranAmount,
            selected: false
          }));

          pairs.forEach((pair: any) => {
            const left = this.sources.find((s) => Number(s.id) === Number(pair?.left?.id));
            const right = this.destinations.find((d) => Number(d.id) === Number(pair?.right?.id));
            const leftId = Number(left?.id);
            const rightId = Number(right?.id);
            if (!Number.isNaN(leftId) && !Number.isNaN(rightId)) {
              this.pairLookup.set(leftId, rightId);
              this.pairLookup.set(rightId, leftId);
            }
            if (left) {
              flattenedRows.push(left);
            }
            if (right) {
              flattenedRows.push(right);
            }
          });

          this.transactions = flattenedRows;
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
    if (this.isSingleTableMode || this.isMatchMode) {
      this.filteredTransactions = [...this.transactions];
      this.pageIndex = 0;
      this.updatePagedTransactions();
      return;
    }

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

    if (this.isSingleTableMode || this.isMatchMode) {
      this.filteredTransactions = raw
        ? this.transactions.filter(tx => this.matchesSingleTable(tx, raw))
        : [...this.transactions];

      this.pageIndex = 0;
      this.updatePagedTransactions();
      return;
    }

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

  private matchesSingleTable(tx: any, term?: string): boolean {
    if (!tx || !term) return false;

    const t = this.normalize(term);
    const normalizedAmountTerm = this.normalizeAmountText(t);
    const normalizedAmountValue = this.normalizeAmountText(String(tx.tranAmount ?? ''));

    return (
      this.normalize(tx.rrn).includes(t) ||
      this.normalize(tx.tranType).includes(t) ||
      this.normalize(tx.tranParticular).includes(t) ||
      this.normalize(tx.source).includes(t) ||
      this.normalize(tx.glName).includes(t) ||
      this.normalize(tx.status).includes(t) ||
      String(tx.tranAmount ?? '').includes(t) ||
      normalizedAmountValue.includes(normalizedAmountTerm) ||
      String(tx.id ?? '').includes(t)
    );
  }

  formatAmount(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }

    const numeric = Number(String(value).replace(/,/g, '').trim());
    if (Number.isNaN(numeric)) {
      return String(value);
    }

    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(numeric);
  }

  private normalizeAmountText(value: string): string {
    return (value || '').replace(/,/g, '').trim();
  }

  onTransactionCheck(tx: any, type: 'source' | 'destination') {
    if (this.isMatchMode) {
      const isChecked = !!tx?.selected;
      const txId = Number(tx?.id);
      const partnerId = this.pairLookup.get(txId);
      const partner = partnerId != null ? this.findTransactionById(partnerId) : null;

      if (partner) {
        partner.selected = isChecked;
      }

      if (isChecked && partnerId != null) {
        const leftId = type === 'source' ? txId : partnerId;
        const rightId = type === 'source' ? partnerId : txId;
        this.addOrUpdatePair(leftId, rightId);
      } else if (partnerId != null) {
        this.removePairByTransactionIds(txId, partnerId);
      } else {
        this.removePairByTransactionIds(txId);
      }

      this.selectedSource = null;
      this.selectedDestination = null;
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

  private findTransactionById(id: number): any | undefined {
    return this.transactions.find(tx => Number(tx.id) === Number(id))
      || this.sources.find(tx => Number(tx.id) === Number(id))
      || this.destinations.find(tx => Number(tx.id) === Number(id));
  }

  onMatchTableSelectionToggle(event: { row: any; selected: boolean }): void {
    if (!this.isMatchMode || !event?.row || this.suppressMatchSelectionChange) {
      return;
    }

    const target = this.findTransactionById(event.row.id);
    if (!target) {
      return;
    }

    target.selected = !!event.selected;
    const type: 'source' | 'destination' =
      this.normalizeSource(target.source) === 'SOURCE' ? 'source' : 'destination';
    this.onTransactionCheck(target, type);

    const partnerId = this.pairLookup.get(Number(target.id));
    if (partnerId != null && this.transactionsTable) {
      const partner = this.findTransactionById(partnerId);
      if (partner) {
        this.suppressMatchSelectionChange = true;
        if (event.selected) {
          this.transactionsTable.selection.select(partner);
        } else {
          this.transactionsTable.selection.deselect(partner);
        }
        this.transactionsTable.syncSelectionState();
        this.suppressMatchSelectionChange = false;
      }
    }
  }

  onMatchTableSelectionChange(selectedRows: any[]): void {
    if (!this.isMatchMode || this.suppressMatchSelectionChange) {
      return;
    }

    const selectedIds = new Set((selectedRows || []).map((row) => Number(row?.id)));
    this.transactions.forEach((tx) => {
      tx.selected = selectedIds.has(Number(tx.id));
    });
  }

  updatePagedTransactions(): void {
    if (this.isSingleTableMode || this.isMatchMode) {
      const start = this.pageIndex * this.pageSize;
      this.pagedTransactions = this.filteredTransactions.slice(start, start + this.pageSize);
      return;
    }

    const sourceStart = this.sourcePageIndex * this.pageSize;
    const destinationStart = this.destinationPageIndex * this.pageSize;

    this.pagedSources = this.filteredSources.slice(sourceStart, sourceStart + this.pageSize);
    this.pagedDestinations = this.filteredDestinations.slice(destinationStart, destinationStart + this.pageSize);
  }

  changePageSize(size: number | string): void {
    this.pageSize = Number(size);
    this.pageIndex = 0;
    this.sourcePageIndex = 0;
    this.destinationPageIndex = 0;
    this.updatePagedTransactions();
  }

  prevPage(type: 'source' | 'destination'): void {
    if (this.isSingleTableMode || this.isMatchMode) {
      if (this.pageIndex > 0) {
        this.pageIndex--;
        this.updatePagedTransactions();
      }
      return;
    }

    if (type === 'source' && this.sourcePageIndex > 0) {
      this.sourcePageIndex--;
    }

    if (type === 'destination' && this.destinationPageIndex > 0) {
      this.destinationPageIndex--;
    }

    this.updatePagedTransactions();
  }

  nextPage(type: 'source' | 'destination'): void {
    if (this.isSingleTableMode || this.isMatchMode) {
      if (this.pageIndex < this.totalPages - 1) {
        this.pageIndex++;
        this.updatePagedTransactions();
      }
      return;
    }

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

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredTransactions.length / this.pageSize));
  }

  get destinationTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredDestinations.length / this.pageSize));
  }

  get sourcePageStart(): number {
    return this.filteredSources.length === 0 ? 0 : this.sourcePageIndex * this.pageSize + 1;
  }

  get pageStart(): number {
    return this.filteredTransactions.length === 0 ? 0 : this.pageIndex * this.pageSize + 1;
  }

  get sourcePageEnd(): number {
    const end = (this.sourcePageIndex + 1) * this.pageSize;
    return Math.min(end, this.filteredSources.length);
  }

  get pageEnd(): number {
    const end = (this.pageIndex + 1) * this.pageSize;
    return Math.min(end, this.filteredTransactions.length);
  }

  get destinationPageStart(): number {
    return this.filteredDestinations.length === 0 ? 0 : this.destinationPageIndex * this.pageSize + 1;
  }

  get destinationPageEnd(): number {
    const end = (this.destinationPageIndex + 1) * this.pageSize;
    return Math.min(end, this.filteredDestinations.length);
  }

  get hasSelectedTransactions(): boolean {
    if (this.isSingleTableMode) {
      return this.pairedSingleSelections.size > 0 && !this.pendingSingleSelection;
    }

    return this.pairedTransactions.length > 0;
  }

  isSingleTableCheckboxDisabled = (row: any): boolean => {
    if (!this.isSingleTableMode || !row) {
      return false;
    }

    if (
      this.pendingSingleSelection &&
      this.pairedSingleSelections.has(row.id) &&
      row.id !== this.pendingSingleSelection.id
    ) {
      return true;
    }

    if (this.transactionsTable?.selection.isSelected(row)) {
      return false;
    }

    if (!this.pendingSingleSelection?.source) {
      return false;
    }

    return this.normalizeSource(row.source) === this.normalizeSource(this.pendingSingleSelection.source);
  };

  onSingleTableSelectionToggle(event: { row: any; selected: boolean }): void {
    if (!this.isSingleTableMode || !event?.row || !this.transactionsTable) {
      return;
    }

    const { row, selected } = event;

    if (selected) {
      if (!this.pendingSingleSelection) {
        this.pendingSingleSelection = row;
        this.updateSingleTableInstruction(row);
        this.transactionsTable.syncSelectionState();
        return;
      }

      if (this.normalizeSource(this.pendingSingleSelection.source) === this.normalizeSource(row.source)) {
        this.transactionsTable.selection.deselect(row);
        this.transactionsTable.syncSelectionState();
        return;
      }

      this.pairedSingleSelections.set(this.pendingSingleSelection.id, row.id);
      this.pairedSingleSelections.set(row.id, this.pendingSingleSelection.id);
      this.pendingSingleSelection = null;
      this.singleTableSelectionInstruction = '';
      this.transactionsTable.syncSelectionState();
      return;
    }

    const partnerId = this.pairedSingleSelections.get(row.id);
    if (partnerId != null) {
      const partnerRow = this.transactions.find(tx => tx.id === partnerId);
      this.pairedSingleSelections.delete(row.id);
      this.pairedSingleSelections.delete(partnerId);
      if (partnerRow) {
        this.transactionsTable.selection.deselect(partnerRow);
      }
      this.pendingSingleSelection = null;
      this.singleTableSelectionInstruction = '';
      this.transactionsTable.syncSelectionState();
      return;
    }

    if (this.pendingSingleSelection?.id === row.id) {
      this.pendingSingleSelection = null;
      this.singleTableSelectionInstruction = '';
      this.transactionsTable.syncSelectionState();
    }
  }

  onSingleTableSelectionChange(selectedRows: any[]): void {
    if (!selectedRows?.length && !this.pendingSingleSelection) {
      this.singleTableSelectionInstruction = '';
    }
  }

  private updateSingleTableInstruction(row: any): void {
    const source = this.normalizeSource(row?.source);

    if (source === 'SOURCE') {
      this.singleTableSelectionInstruction = 'Source record selected. Select the corresponding record from destination.';
      return;
    }

    if (source === 'DESTINATION') {
      this.singleTableSelectionInstruction = 'Destination record selected. Select the corresponding record from source.';
      return;
    }

    this.singleTableSelectionInstruction = `Record selected from ${source}. Select the corresponding record to continue.`;
  }

  private normalizeSource(source: any): string {
    return String(source || '').trim().toUpperCase();
  }

  selectTransactions() {
    const moduleTypeId = +this.route.snapshot.queryParams['moduleTypeId'];
    const transactionDate = this.route.snapshot.queryParams['transactionDate'];
    const status = this.route.snapshot.queryParams['status'];

    if (this.isSingleTableMode) {
      const selectedIds: number[] = [];
      const processed = new Set<number>();

      for (const [leftId, rightId] of this.pairedSingleSelections.entries()) {
        if (processed.has(leftId) || processed.has(rightId)) {
          continue;
        }

        const leftRow = this.transactions.find(tx => tx.id === leftId);
        const rightRow = this.transactions.find(tx => tx.id === rightId);

        if (!leftRow || !rightRow) {
          continue;
        }

        const sourceFirst = this.normalizeSource(leftRow.source) === 'SOURCE' ? leftRow : rightRow;
        const destinationSecond = sourceFirst === leftRow ? rightRow : leftRow;

        selectedIds.push(sourceFirst.id, destinationSecond.id);
        processed.add(leftId);
        processed.add(rightId);
      }

      if (selectedIds.length === 0) {
        return;
      }

      this.router.navigate(
        ['users/initiate-recon'],
        {
          state: {
            transactionIds: selectedIds,
            transactions: selectedIds.join(', '),
            moduleTypeId,
            transactionDate,
            status
          }
        }
      );
      return;
    }

    if (this.pairedTransactions.length === 0) return;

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
    const moduleTypeId = +this.route.snapshot.queryParams['moduleTypeId'] || null;
    const transactionDate = this.route.snapshot.queryParams['transactionDate'] || null;
    const status = this.route.snapshot.queryParams['status'] || 'Exception';

    const selectedTransactionIds = this.isSingleTableMode
      ? (this.transactionsTable?.selection.selected || []).map((tx: any) => tx.id).filter((id: any) => id != null)
      : [];

    this.router.navigate(["users/initiate-recon"], {
      state: {
        moduleTypeId,
        transactionDate,
        status,
        transactionIds: selectedTransactionIds,
        transactions: selectedTransactionIds.join(', ')
      }
    });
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

  onSingleTransactionToggle(): void {
    // ngModel already updates the row; this method keeps the template intent explicit.
  }

  closeDetail(): void {
    this.viewedTransaction = null;
  }
}
