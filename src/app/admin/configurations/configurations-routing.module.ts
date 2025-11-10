import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router"; 
import { ReconManagementComponent } from "./pages/recon-management/recon-management.component";
import { SubsidiaryComponent } from "./glconfigs/subsidiary/subsidiary.component";
import { AddSubsidiaryComponent } from "./glconfigs/subsidiary/add-subsidiary/add-subsidiary.component";
import { ViewSubsidiaryComponent } from "./glconfigs/subsidiary/view-subsidiary/view-subsidiary.component";
import { CurrencyComponent } from "./glconfigs/currency/currency/currency.component";
import { ViewCurrencyComponent } from "./glconfigs/currency/view-currency/view-currency.component";
import { AddCurrencyComponent } from "./glconfigs/currency/add-currency/add-currency.component";

const routes: Routes = [ 
  {
    path: "recon_management",
    component: ReconManagementComponent,
  },
    {
    path: "subsidiary",
    component: SubsidiaryComponent,
  },
    {
    path: "subsidiary/add",
    component: AddSubsidiaryComponent,
  },
    {
    path: "view-subsidiary",
    component: ViewSubsidiaryComponent,
  },

   {
    path: "glconfigs/currency",
    component: CurrencyComponent,
  },
    {
    path: "glconfigs/currency/add",
    component: AddCurrencyComponent,
  },
    {
    path: "view-currency",
    component: ViewCurrencyComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConfigurationsRoutingModule {}
