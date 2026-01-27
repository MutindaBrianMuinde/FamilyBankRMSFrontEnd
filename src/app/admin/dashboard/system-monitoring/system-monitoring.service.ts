// src/app/admin/dashboard/system-monitoring/system-monitoring.service.ts
import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "src/environments/environment";

@Injectable({
  providedIn: "root",
})
export class SystemMonitoringService {
  private baseUrl = `${environment.baseUrl}/actuator`;

  constructor(private http: HttpClient) {}

  getHealth(): Observable<any> {
    return this.http.get(`${this.baseUrl}/health`);
  }

  getDiskFree(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/disk.free`);
  }

  getDiskTotal(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/disk.total`);
  }

  getJvmMemoryUsed(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/jvm.memory.used`);
  }

  getJvmMemoryTotal(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/jvm.memory.committed`);
  }

  getExecutorActive(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/executor.active`);
  }

  getExecutorPoolMax(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/executor.pool.max`);
  }

  getCoreCount(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/system.cpu.count`);
  }

  getJvmUptime(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/process.uptime`);
  }

  getHttpRequestsTotal(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/http.server.requests`);
  }

  getHttpRequestsSuccess(): Observable<any> {
    return this.http.get(
      `${this.baseUrl}/metrics/http.server.requests?tag=status:200`,
    );
  }

  getHttpRequestsErrors(): Observable<any> {
    return this.http.get(
      `${this.baseUrl}/metrics/http.server.requests?tag=status:500`,
    );
  }

  getHttpRequests(): Observable<any> {
    return this.http.get(`${this.baseUrl}/metrics/http.server.requests`);
  }

  getHttpRequestsByOutcome(
    outcome: "SUCCESS" | "CLIENT_ERROR" | "SERVER_ERROR",
  ): Observable<any> {
    return this.http.get(
      `${this.baseUrl}/metrics/http.server.requests?tag=outcome:${outcome}`,
    );
  }
}
