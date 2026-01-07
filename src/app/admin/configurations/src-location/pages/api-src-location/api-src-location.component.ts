import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ApiAttributeType, AuthType } from '../add-src-location/add-src-location.component';

@Component({
  selector: 'app-api-src-location',
  standalone: false,
  templateUrl: './api-src-location.component.html',
  styleUrl: './api-src-location.component.sass'
})
export class ApiSrcLocationComponent {
 @Input() isEditMode = false;
  @Input() initialData: any = null;
  @Output() save = new EventEmitter<any>();

  apiTesterForm: FormGroup;
  apiConfigForm: FormGroup;
  httpMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
  authTypes = Object.values(AuthType);
  attributeTypes = Object.values(ApiAttributeType);

  apiResponse: any = null;
  apiLoading = false;
  statusCode: number | null = null;
  responseTime = 0;

   configStep = 1;
    apiStep = 1;
    showApiConfiguration = false;

  private destroy$ = new Subject<void>();

  constructor(private fb: FormBuilder, private http: HttpClient, private snackBar: MatSnackBar) {
    this.apiTesterForm = this.createApiTesterForm();
    this.apiConfigForm = this.createApiConfigForm();
  }

  ngOnInit(): void {
    if (this.initialData) {
      this.apiConfigForm.patchValue(this.initialData);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ----------- Forms -----------
  private createApiTesterForm(): FormGroup {
    return this.fb.group({
      method: ['GET'],
      url: [''],
      authType: [AuthType.NO_AUTH],
      apiKey: [''],
      apiKeyHeader: ['X-API-Key'],
      bearerToken: [''],
      basicUsername: [''],
      basicPassword: [''],
      jwtToken: [''],
      oauth2Token: [''],
      params: this.fb.array([]),
      headers: this.fb.array([this.createKeyValuePair()]),
      body: ['']
    });
  }

  private createApiConfigForm(): FormGroup {
    return this.fb.group({
      localPath: ['', Validators.required],
      remotePath: ['', Validators.required],
      hostname: ['', Validators.required],
      username: [''],
      password: [''],
      authType: [AuthType.NO_AUTH, Validators.required],
      apiKey: [''],
      apiKeyHeader: [''],
      bearerToken: [''],
      basicUsername: [''],
      basicPassword: [''],
      jwtToken: [''],
      oauth2Token: [''],
      bodyJson: [''],
      configHeaders: this.fb.array([this.createKeyValuePair()]),
      apiAttributes: this.fb.array([]),
      reconFileConfigId: [null, Validators.required]
    });
  }

  private createKeyValuePair(): FormGroup {
    return this.fb.group({ key: [''], value: [''] });
  }

  private createApiAttribute(): FormGroup {
    return this.fb.group({
      attributeName: ['', Validators.required],
      attributeValue: ['', Validators.required],
      type: ['PARAMS', Validators.required]
    });
  }

  // ----------- FormArray Getters -----------
  get testerParams(): FormArray { return this.apiTesterForm.get('params') as FormArray; }
  get testerHeaders(): FormArray { return this.apiTesterForm.get('headers') as FormArray; }
  get configHeaders(): FormArray { return this.apiConfigForm.get('configHeaders') as FormArray; }
  get apiAttributes(): FormArray { return this.apiConfigForm.get('apiAttributes') as FormArray; }

  addTesterParam(): void { this.testerParams.push(this.createKeyValuePair()); }
  removeTesterParam(index: number): void { this.testerParams.removeAt(index); }
  addTesterHeader(): void { this.testerHeaders.push(this.createKeyValuePair()); }
  removeTesterHeader(index: number): void { if (this.testerHeaders.length > 1) this.testerHeaders.removeAt(index); }
  addConfigHeader(): void { this.configHeaders.push(this.createKeyValuePair()); }
  removeConfigHeader(index: number): void { if (this.configHeaders.length > 1) this.configHeaders.removeAt(index); }
  addApiAttribute(): void { this.apiAttributes.push(this.createApiAttribute()); }
  removeApiAttribute(index: number): void { this.apiAttributes.removeAt(index); }

  getTesterAuthType(): string { return this.apiTesterForm.get('authType')?.value || AuthType.NO_AUTH; }
  getConfigAuthType(): string { return this.apiConfigForm.get('authType')?.value || AuthType.NO_AUTH; }

  // ----------- API Request -----------
  sendApiRequest(): void {
    const method = this.apiTesterForm.value.method;
    let url = this.apiTesterForm.value.url;

    if (!url) {
      this.snackBar.open('Please enter a URL', 'Close', { duration: 2000 });
      return;
    }

    // Query params
    const params = this.testerParams.value.filter((p: any) => p.key);
    if (params.length) {
      const queryString = params.map((p: any) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`).join('&');
      url += (url.includes('?') ? '&' : '?') + queryString;
    }

    // Headers
    let httpHeaders = new HttpHeaders();
    this.testerHeaders.value.filter((h: any) => h.key).forEach((h: any) => { httpHeaders = httpHeaders.set(h.key, h.value); });

    httpHeaders = this.addAuthHeaders(httpHeaders, this.getTesterAuthType(), this.apiTesterForm.value);

    const body = this.apiTesterForm.value.body ? JSON.parse(this.apiTesterForm.value.body) : {};
    this.apiLoading = true;
    this.apiResponse = null;
    this.statusCode = null;
    const startTime = Date.now();

    let request;
    switch (method) {
      case 'POST': request = this.http.post(url, body, { headers: httpHeaders, observe: 'response' }); break;
      case 'PUT': request = this.http.put(url, body, { headers: httpHeaders, observe: 'response' }); break;
      case 'DELETE': request = this.http.delete(url, { headers: httpHeaders, observe: 'response' }); break;
      case 'PATCH': request = this.http.patch(url, body, { headers: httpHeaders, observe: 'response' }); break;
      default: request = this.http.get(url, { headers: httpHeaders, observe: 'response' });
    }

    request.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.responseTime = Date.now() - startTime;
        this.statusCode = res.status;
        this.apiResponse = res.body;
        this.apiLoading = false;
        this.snackBar.open(`Request successful - ${res.status}`, 'Close', { duration: 2000 });
      },
      error: (err: any) => {
        this.responseTime = Date.now() - startTime;
        this.statusCode = err.status || 0;
        this.apiResponse = err.error || { message: err.message };
        this.apiLoading = false;
        this.snackBar.open(`Request failed - ${err.status || 'Network Error'}`, 'Close', { duration: 3000 });
      }
    });
  }

  private addAuthHeaders(headers: HttpHeaders, authType: string, formValue: any): HttpHeaders {
    switch (authType) {
      case AuthType.API_KEY:
        if (formValue.apiKey && formValue.apiKeyHeader) headers = headers.set(formValue.apiKeyHeader, formValue.apiKey);
        break;
      case AuthType.BEARER_TOKEN: if (formValue.bearerToken) headers = headers.set('Authorization', `Bearer ${formValue.bearerToken}`); break;
      case AuthType.BASIC_AUTH:
        if (formValue.basicUsername && formValue.basicPassword) {
          headers = headers.set('Authorization', `Basic ${btoa(`${formValue.basicUsername}:${formValue.basicPassword}`)}`);
        }
        break;
      case AuthType.JWT_BEARER: if (formValue.jwtToken) headers = headers.set('Authorization', `Bearer ${formValue.jwtToken}`); break;
      case AuthType.OAUTH2: if (formValue.oauth2Token) headers = headers.set('Authorization', `Bearer ${formValue.oauth2Token}`); break;
    }
    return headers;
  }

  onSubmit(): void {
    if (!this.apiConfigForm.valid) {
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      this.apiConfigForm.markAllAsTouched();
      return;
    }
    const data = { ...this.apiConfigForm.value, apiAttributes: this.apiAttributes.value };
    this.save.emit(data);
  }

   changeApiStep(step: number): void {
    this.apiStep = step;
    if (step === 2) {
      this.configStep = 1; // Reset to first config step when switching to config
    }
  }
}
