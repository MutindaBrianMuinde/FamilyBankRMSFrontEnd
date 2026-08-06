// module-type-handler.service.ts
import { Injectable } from '@angular/core';
import { ReconService } from '../../recon-status/recon.service';
import { ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';

interface ModuleType {
  id: number;
  name: string;
  processType?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ModuleTypeHandlerService {
  moduleTypes: ModuleType[] = [];
  moduleTypeOptions: ModuleTypeOption[] = [];

  constructor(private reconService: ReconService) {}

  loadModuleTypes(onSuccess?: () => void, onError?: (err: any) => void): void {
    this.reconService.getAllModuleTypes(0, 1000, 'moduleName', 'asc').subscribe({
      next: (moduleTypes) => {
        this.moduleTypes = (Array.isArray(moduleTypes) ? moduleTypes : []).filter(
          (moduleType) => moduleType?.processType === 'RECONCILIATION'
        );
        this.prepareModuleTypeOptions();
        if (onSuccess) onSuccess();
      },
      error: (err) => {
        console.error('Failed to load module types', err);
        if (onError) onError(err);
      }
    });
  }

  private prepareModuleTypeOptions(): void {
    this.moduleTypeOptions = this.moduleTypes.map(m => ({
      id: m.id,
      name: m.name
    }));
  }

  getModuleTypeName(id: number): string {
    return this.moduleTypes.find(m => m.id === id)?.name || 'Unknown';
  }
}