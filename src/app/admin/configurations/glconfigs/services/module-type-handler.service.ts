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


      // Get current cached value synchronously (what components are trying to access)
  get moduleTypes(): ModuleType[] {
    return this.moduleTypesSubject.value;
  }

   // Get current cached value synchronously (alternative method)
  getCurrentModuleTypes(): ModuleType[] {
    return this.moduleTypesSubject.value;
  }
}





