import { BehaviorSubject, filter, Observable, take } from "rxjs";
import { ModuleType, ReconService } from "../../recon-status/recon.service";
import { Injectable } from "@angular/core";
import { ModuleTypeOption } from "src/app/shared/components/dynamic-tables/dynamic-tables.component";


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

public loadModuleTypes(onSuccess?: () => void, onError?: (err: any) => void): void {
  this.moduleservice.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
    next: (moduleTypes) => {
      this.moduleTypesSubject.next(moduleTypes);
      if (onSuccess) onSuccess();
    },
    error: (err) => {
      console.error('Failed to load module types', err);
      if (onError) onError(err);
    }
  });
}

  // NO CONSOLE.LOG IN GETTERS!
  get moduleTypeOptions(): ModuleTypeOption[] {
    return this.moduleTypesSubject.value.map(m => ({
      id: m.id,
      name: m.name
    }));
  }
// Anyone can subscribe and get the cached data immediately without triggering a new API call
  getModuleTypes(): Observable<ModuleType[]> {
    return this.moduleTypes$.pipe(
      filter(types => types.length > 0),
      take(1)
    );
  }


      // Get current cached value synchronously
  get moduleTypes(): ModuleType[] {
    return this.moduleTypesSubject.value;
  }

  
  getCurrentModuleTypes(): ModuleType[] {
    return this.moduleTypesSubject.value;
  }




  //   get moduleTypeOptions(): ModuleTypeOption[] {
  //    return this.moduleTypesSubject.value.map(m => ({
  //     id: m.id,
  //     name: m.name
  //   }));
  // }

  getModuleTypeName(id: number): string {
    return this.moduleTypes.find(m => m.id === id)?.name || 'Unknown';
  }

  refresh(): void {
    this.loadModuleTypes();
  }
}





