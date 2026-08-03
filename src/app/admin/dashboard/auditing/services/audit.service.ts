import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../../environments/environment";
import { Observable } from "rxjs";

@Injectable({
  providedIn: "root",
})
export class AuditService {
  private url = environment.apiUrl + "/api/v1/audit";

  constructor(private _http: HttpClient) { }

  getAllByDate(date: string, page: number, size: number, sortBy: any, direction: string): Observable<any> {
    const url = this.url + "/get-by-date";
    return this._http.get(url, { params: { date, page, size, sortBy, direction } });
  }
}