import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class FileConfigService {
  constructor(private http: HttpClient) { }

  createFileConfig(config){
    const ccreateFileConfigUrl = `${environment.baseUrl}/api/v1/recon-file-config/add`;

    return this.http.post<any>(ccreateFileConfigUrl, config);
  }

  fetchAllFileConfigurations(params){
    const fetchAllFileConfigurationsUrl = `${environment.baseUrl}/api/v1/recon-file-config/all`;

    return this.http.get<any>(fetchAllFileConfigurationsUrl, { params });
  }

  fetchFileConfigurationsByReconType(params){
    const fetchAllFileConfigurationsUrl = `${environment.baseUrl}/api/v1/recon-file-config/recon-type`;

    return this.http.get<any>(fetchAllFileConfigurationsUrl, { params });
  }

  fetchReconTypes(){
    const fetchReconTypesUrl = `${environment.baseUrl}/api/v1/recon-file-config/recon-types`;

    return this.http.get<any>(fetchReconTypesUrl);
  }

  updateFileConfiguration(config){
    const updateFileConfigurationUrl = `${environment.baseUrl}/api/v1/recon-file-config/update`;

    return this.http.put<any>(updateFileConfigurationUrl, config);
  }

  updateFileConfigurationStatus(id, config){
    const updateFileConfigurationStatusUrl = `${environment.baseUrl}/api/v1/recon-file-config/update/${id}`;

    return this.http.put<any>(updateFileConfigurationStatusUrl, config);
  }

  findFileConfigById(id){
    const findFileConfigByIdUrl = `${environment.baseUrl}/api/v1/recon-file-config/${id}`;

    return this.http.get<any>(findFileConfigByIdUrl);
  }

  deleteFileConfigById(id){
    const deleteFileConfigByIdUrl = `${environment.baseUrl}/api/v1/recon-file-config/${id}`;

    return this.http.delete<any>(deleteFileConfigByIdUrl);
  }

}
