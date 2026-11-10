import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';

export enum ScheduleFrequency {
    DAILY = 'DAILY',
    WEEKLY = 'WEEKLY',
    MONTHLY = 'MONTHLY'
}

export enum ScheduleStatus {
    ACTIVE = 'ACTIVE',
    PAUSED = 'PAUSED',
    EXPIRED = 'EXPIRED'
}

export enum ReconDateMode {
    TODAY = 'TODAY',
    PREVIOUS_DAY = 'PREVIOUS_DAY',
    PREVIOUS_BUSINESS_DAY = 'PREVIOUS_BUSINESS_DAY',
    LAST_N_DAYS_RANGE = 'LAST_N_DAYS_RANGE'
}

export enum ProceedPolicy {
    FAIL = 'FAIL',
    PROCEED_ON_NON_BUSINESS_DAYS = 'PROCEED_ON_NON_BUSINESS_DAYS',
    ALWAYS_PROCEED = 'ALWAYS_PROCEED'
}

export enum MisfirePolicy {
    RUN_ONCE = 'RUN_ONCE',
    SKIP = 'SKIP'
}

export enum RunTrigger {
    SCHEDULED = 'SCHEDULED',
    RUN_NOW = 'RUN_NOW',
    RETRY = 'RETRY'
}

export enum RunOutcome {
    RUNNING = 'RUNNING',
    COMPLETED = 'COMPLETED',
    FAILED = 'FAILED',
    FILE_MISSING = 'FILE_MISSING',
    DATE_MISMATCH = 'DATE_MISMATCH',
    BLOCKED_BY_PRECONDITION = 'BLOCKED_BY_PRECONDITION',
    SKIPPED_ALREADY_DONE = 'SKIPPED_ALREADY_DONE',
    SKIPPED_NON_WORKING_DAY = 'SKIPPED_NON_WORKING_DAY',
    BUSY = 'BUSY',
    INTERRUPTED = 'INTERRUPTED'
}

export type DayOfWeek =
    | 'MONDAY'
    | 'TUESDAY'
    | 'WEDNESDAY'
    | 'THURSDAY'
    | 'FRIDAY'
    | 'SATURDAY'
    | 'SUNDAY';

export interface ReconScheduleRequest {
    moduleTypeId: number;
    sessionId: number | null;
    frequency: ScheduleFrequency;
    timeOfDay: string;
    daysOfWeek?: DayOfWeek[];
    dayOfMonth?: number | null;
    lastDayOfMonth?: boolean;
    activeFrom?: string | null;
    activeUntil?: string | null;
    skipWeekends: boolean;
    skipDates: string[];
    reconDateMode: ReconDateMode;
    rangeDays?: number | null;
    onFileMiss: ProceedPolicy;
    onDateMismatch: ProceedPolicy;
    recipientEmails: string[];
    misfirePolicy: MisfirePolicy;
    misfireGraceMinutes: number;
    maxRetries: number;
    retryDelayMinutes: number;
}

export interface ReconSchedule extends ReconScheduleRequest {
    id: number;
    moduleName?: string;
    moduleTypeName?: string;
    sessionName?: string;
    status: ScheduleStatus;
    nextRunAt?: string;
    lastRunAt?: string;
    lastRunOutcome?: RunOutcome;
    lastOutcome?: RunOutcome;
    createdAt?: string;
    createdBy?: string;
    updatedAt?: string;
    updatedBy?: string;
}

export interface ScheduleRun {
    id: number;
    scheduleId: number;
    trigger: RunTrigger;
    scheduledFor?: string;
    scheduledSlot?: string;
    scheduledAt?: string;
    attempt: number;
    reconDates?: string[];
    outcome: RunOutcome;
    startedAt?: string;
    completedAt?: string;
    message?: string;
    node?: string;
    retryAt?: string;
    notifiedAt?: string;
}

export interface SchedulePage<T> {
    data: T[];
    currentPage: number;
    totalItems: number;
    totalPages: number;
}

export interface ModuleTypeOption {
    id: number;
    moduleName: string;
    name?: string;
    reconType?: string;
    status?: boolean;
    sessions?: Array<{ id: number; sessionName: string }>;
}

@Injectable({
    providedIn: 'root'
})
export class ReconSchedulerService {
    private readonly apiUrl = `${environment.apiUrl}/api/v1/recon/schedules`;
    private readonly moduleTypeUrl = `${environment.apiUrl}/api/v1/module-type`;

    constructor(private http: HttpClient) { }

    getAll(moduleTypeId?: number, page: number = 0, size: number = 20): Observable<any> {
        let params = new HttpParams()
            .set('page', page.toString())
            .set('size', size.toString());

        if (moduleTypeId !== undefined && moduleTypeId !== null) {
            params = params.set('moduleTypeId', moduleTypeId.toString());
        }

        return this.http.get<any>(`${this.apiUrl}/all`, { params });
    }

    getById(id: number): Observable<ReconSchedule> {
        return this.http.get<any>(`${this.apiUrl}/${id}`).pipe(
            map(response => response?.result ?? response?.entity ?? response)
        );
    }

    create(data: ReconScheduleRequest): Observable<ReconSchedule> {
        return this.http.post<any>(`${this.apiUrl}/create`, data).pipe(
            map(response => response?.result ?? response?.entity ?? response)
        );
    }

    update(id: number, data: ReconScheduleRequest): Observable<ReconSchedule> {
        return this.http.put<any>(`${this.apiUrl}/${id}`, data).pipe(
            map(response => response?.result ?? response?.entity ?? response)
        );
    }

    delete(id: number): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    pause(id: number): Observable<ReconSchedule> {
        return this.http.post<any>(`${this.apiUrl}/${id}/pause`, null).pipe(
            map(response => response?.result ?? response?.entity ?? response)
        );
    }

    resume(id: number): Observable<ReconSchedule> {
        return this.http.post<any>(`${this.apiUrl}/${id}/resume`, null).pipe(
            map(response => response?.result ?? response?.entity ?? response)
        );
    }

    runNow(id: number): Observable<ScheduleRun> {
        return this.http.post<any>(`${this.apiUrl}/${id}/run-now`, null).pipe(
            map(response => response?.result ?? response?.entity ?? response)
        );
    }

    getRuns(id: number, page: number = 0, size: number = 20): Observable<SchedulePage<ScheduleRun>> {
        const params = new HttpParams()
            .set('page', page.toString())
            .set('size', size.toString());

        return this.http.get<any>(`${this.apiUrl}/${id}/runs`, { params }).pipe(
            map(response => {
                const result = response?.result ?? response?.entity ?? response;
                return {
                    data: result?.data ?? result?.content ?? [],
                    currentPage: result?.currentPage ?? result?.number ?? page,
                    totalItems: result?.totalItems ?? result?.totalElements ?? 0,
                    totalPages: result?.totalPages ?? 0
                };
            })
        );
    }

    retry(runId: number): Observable<ScheduleRun> {
        return this.http.post<any>(`${this.apiUrl}/runs/${runId}/retry`, null).pipe(
            map(response => response?.result ?? response?.entity ?? response)
        );
    }

    getModuleTypes(): Observable<ModuleTypeOption[]> {
        const params = new HttpParams()
            .set('page', '0')
            .set('size', '1000')
            .set('sortBy', 'moduleName')
            .set('direction', 'asc');

        return this.http.get<any>(`${this.moduleTypeUrl}/getAll`, { params }).pipe(
            map(response => {
                const result = response?.result ?? response?.entity ?? response;
                const data = result?.data ?? result?.content ?? (Array.isArray(result) ? result : []);
                return data
                    .filter((moduleType: ModuleTypeOption) => moduleType.status !== false)
                    .map((moduleType: ModuleTypeOption) => ({
                        ...moduleType,
                        moduleName: moduleType.moduleName || moduleType.name || `Module ${moduleType.id}`
                    }));
            })
        );
    }
}
