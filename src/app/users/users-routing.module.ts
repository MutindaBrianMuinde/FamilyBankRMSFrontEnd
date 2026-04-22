import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";
import { ReconciliationDashboardComponent } from "./reconciliation/reconciliation-dashboard/reconciliation-dashboard.component";
import { ViewReconComponent } from "./reconciliation/view-recon/view-recon.component";
import { ManualTriggersComponent } from "./manual-triggers/manual-triggers/manual-triggers.component";
import { InitiateReconComponent } from "./manual-triggers/initiate-recon/initiate-recon.component";
import { RollbackComponent } from "./rollback/rollback.component";
import { TransactionsLookupComponent } from "./manual-triggers/transactions-lookup/transactions-lookup.component";
import { ViewTransactionComponent } from "./manual-triggers/view-transaction/view-transaction.component";
import { ViewRollbackComponent } from "./rollback/view-rollback/view-rollback.component";
import { EngineContextComponent } from "./engine/engine-context/engine-context.component";
import { AddEngineContextComponent } from "./engine/add-engine-context/add-engine-context.component";
import { ViewEngineContextComponent } from "./engine/view-engine-context/view-engine-context.component";
import { GlReconAnalyticsComponent } from "./reconciliation/gl-recon-analytics/gl-recon-analytics.component";
import { AuthGuard } from "../core/guard/auth.guard";
import { PermissionsReference } from "../data/types/permissions-reference";
const Permissions = PermissionsReference;
const routes: Routes = [
  {
    path: "reconciliation-dashboard",
    component: ReconciliationDashboardComponent,
  },
  {
    path: "reconciliation-dashboard/mgt",
    component: ReconciliationDashboardComponent,
  },
  {
    path: "reconciliation-dashboard/gl-reconciliation-analytics",
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.INITIALIZE_RECONCILIATION,
      Permissions.VIEW_RECON_MANAGEMENT_RECORDS,
      Permissions.CHECK_VARIANCE,
      Permissions.VALIDATE_HTTUM,
      Permissions.VERIFY_HTTUM,
    ]},
    component: ReconciliationDashboardComponent,
  },
  {
    path: "view-recon",
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.VIEW_RECON_MANAGEMENT_RECORDS
    ] },
    component: ViewReconComponent,
  },
  {
    path: "manual-triggers",
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.VIEW_MANUAL_MATCHING,
      Permissions.EDIT_MANUAL_MATCHING,
      Permissions.CREATE_MANUAL_MATCHING,
      Permissions.REJECT_MANUAL_MATCHING,
      Permissions.APPROVE_MANUAL_MATCHING
    ] },
    component: ManualTriggersComponent,
  },
  {
    path: "manual-triggers/view/:batchId",
    canActivate: [AuthGuard],
    data: { permissions: [Permissions.VIEW_MANUAL_MATCHING] },
    component: ViewTransactionComponent,
  },
  {
    path: "engine-context",
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.VIEW_ENGINE_CONTEXT,
      Permissions.EDIT_ENGINE_CONTEXT,
      Permissions.CREATE_ENGINE_CONTEXT,
      Permissions.DELETE_ENGINE_CONTEXT

    ] },
    children: [
      { path: '', 
        data: { permissions: [
      Permissions.VIEW_ENGINE_CONTEXT,
      Permissions.EDIT_ENGINE_CONTEXT,
      Permissions.CREATE_ENGINE_CONTEXT,
      Permissions.DELETE_ENGINE_CONTEXT
      ]},
        component: EngineContextComponent
      },
      {
        path: 'add', 
        canActivate: [AuthGuard], 
        data: { permissions: [
          Permissions.CREATE_ENGINE_CONTEXT,
          Permissions.EDIT_ENGINE_CONTEXT
        ] },
        component: AddEngineContextComponent 
      },
      { 
        path: 'edit/:id',
        canActivate: [AuthGuard], 
        data: { permissions: [
          Permissions.CREATE_ENGINE_CONTEXT,
          Permissions.EDIT_ENGINE_CONTEXT,
        ] },
        component:  AddEngineContextComponent 
      },
      { 
        path: 'view/:id',
        canActivate: [AuthGuard],
        data: { permissions: [
          Permissions.VIEW_ENGINE_CONTEXT 
        ]},
        component: ViewEngineContextComponent }
    ],
  },
  {
    path: "initiate-recon",
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.INITIALIZE_RECONCILIATION
    ]},
    component: InitiateReconComponent,
  },
  {
    path: "rollback",
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.VIEW_ROLLBACK,
      Permissions.CREATE_ROLLBACK,
      Permissions.EDIT_ROLLBACK,
      Permissions.APPROVE_ROLLBACK,
      Permissions.REJECT_ROLLBACK,
    ]},
    children: [
    { path: '',
      data: { permissions: [
      Permissions.VIEW_ROLLBACK,
      Permissions.CREATE_ROLLBACK,
      Permissions.EDIT_ROLLBACK,
      Permissions.APPROVE_ROLLBACK,
      Permissions.REJECT_ROLLBACK,
    ]},
      component: RollbackComponent 
    },
    { 
      path: 'view/:id',
      canActivate: [AuthGuard],
      data: { permissions: [
        Permissions.VIEW_ROLLBACK,
        Permissions.CREATE_ROLLBACK,
      ]},
      component: ViewRollbackComponent },
    ],
  },
   {
    path: "transactions-lookup",
    component: TransactionsLookupComponent,
  },
  {
    path: 'gl-analytics',
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.INITIALIZE_RECONCILIATION,
      Permissions.VIEW_RECON_MANAGEMENT_RECORDS,
    ]},
    component: GlReconAnalyticsComponent
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class UsersRoutingModule {}
