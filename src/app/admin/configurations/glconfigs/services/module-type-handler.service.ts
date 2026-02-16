import { BehaviorSubject, filter, Observable, take } from "rxjs";
// import { ConfigshandlerService, ModuleType } from "./configshandler.service";
import { ModuleType, ReconService } from "../../recon-status/recon.service";
import { Injectable } from "@angular/core";

@Injectable({
  providedIn: 'root'
})
export class ModuleTypeHandlerService {
    // This BehaviorSubject holds the data in memory

  private moduleTypesSubject = new BehaviorSubject<ModuleType[]>([]);
  moduleTypes$ = this.moduleTypesSubject.asObservable();

  constructor(private moduleservice: ReconService) {
    this.loadModuleTypes();
  }

  public loadModuleTypes(): void {
    this.moduleservice.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
      next: (moduleTypes) => {
        this.moduleTypesSubject.next(moduleTypes);
      },
      error: (err) => console.error('Failed to load module types', err)
    });
  }
// Anyone can subscribe and get the cached data immediately without triggering a new API call
  getModuleTypes(): Observable<ModuleType[]> {
    return this.moduleTypes$.pipe(
      filter(types => types.length > 0),
      take(1)
    );
  }


    // Get current cached value synchronously

  getCurrentModuleTypes(): ModuleType[] {
    return this.moduleTypesSubject.value;
  }
}






// // module-type-handler.service.ts
// import { Injectable } from '@angular/core';
// import { Observable } from 'rxjs';
// import { tap } from 'rxjs/operators';
// import { ReconService } from '../../recon-status/recon.service';
// import { ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';

// interface ModuleType {
//   id: number;
//   name: string;
// }

// @Injectable({
//   providedIn: 'root'
// })
// export class ModuleTypeHandlerService {
//   moduleTypes: ModuleType[] = [];
//   moduleTypeOptions: ModuleTypeOption[] = [];

//   constructor(private reconService: ReconService) {}

//   loadModuleTypes(onSuccess?: () => void, onError?: (err: any) => void): void {
//     this.reconService.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
//       next: (moduleTypes) => {
//         this.moduleTypes = moduleTypes;
//         this.prepareModuleTypeOptions();
//         if (onSuccess) onSuccess();
//       },
//       error: (err) => {
//         console.error('Failed to load module types', err);
//         if (onError) onError(err);
//       }
//     });
//   }

//   private prepareModuleTypeOptions(): void {
//     this.moduleTypeOptions = this.moduleTypes.map(m => ({
//       id: m.id,
//       name: m.name
//     }));
//   }

//   getModuleTypeName(id: number): string {
//     return this.moduleTypes.find(m => m.id === id)?.name || 'Unknown';
//   }
// }