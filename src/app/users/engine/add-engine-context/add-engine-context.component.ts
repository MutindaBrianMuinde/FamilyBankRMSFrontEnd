import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, finalize } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';



export enum AmountOperation {
  DIVIDE = 'DIVIDE',
  SUBTRACT = 'SUBTRACT',
  ADD = 'ADD',
  MULTIPLY = 'MULTIPLY',
}


export enum SourceType {
  SOURCE = 'SOURCE',
  THIRD_PARTY = 'THIRD_PARTY',
}

interface EngineContextPayload {
  moduleTypeId: number;
  sourceType: string;
  columnName: string;
  operation: AmountOperation;
  operationValue: number;
  active: boolean;
  description: string;
  engageValueStreaming: boolean;
}

interface ModuleTypeLookup {
  id: number;
  moduleName: string;
}

@Component({
  selector: 'app-add-engine-context',
  standalone: false,
  templateUrl: './add-engine-context.component.html',
  styleUrl: './add-engine-context.component.scss',
})
export class AddEngineContextComponent {

}
