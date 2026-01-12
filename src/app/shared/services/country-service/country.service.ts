import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { Country } from 'src/app/core/models/country.model';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CountryService {
  private countries: Country[] = [];
  private selectedSubsidiary = new BehaviorSubject<string | null>(null);
  selectedSubsidiary$ = this.selectedSubsidiary.asObservable();

  constructor(private http: HttpClient) {}

  loadCountries() {
    return this.http
      .get<Country[]>('assets/data/countries.json')
      .pipe(tap(data => (this.countries = data)));
  }

  getFlagByCountryName(name: string): string | null {
    const country = this.countries.find(
      c => c.name.toUpperCase() === name.toUpperCase()
    );
    return country ? `assets/${country.flag_4x3}` : null;
  }

  saveSelectedSubsidiary(subsidiary: string ){
    this.selectedSubsidiary.next(subsidiary);
  }

  
}
