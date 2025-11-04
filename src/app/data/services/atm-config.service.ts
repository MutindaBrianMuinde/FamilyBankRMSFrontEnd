import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AtmConfigService {

  constructor(private http: HttpClient) { }

  createATMConfig(config){
    const createATMConfigUrl = `${environment.baseUrl}/api/v1/atm-config/add`;

    return this.http.post<any>(createATMConfigUrl, config);
  }

  fetchAllATMConfigurations(){
    const fetchAllATMConfigurationsUrl = `${environment.baseUrl}/api/v1/atm-config/all`;

    return this.http.get<any>(fetchAllATMConfigurationsUrl);
  }

  fecthCountries(){
    const fecthCountriesUrl = `${environment.baseUrl}/api/v1/atm-config/countries`;

    return this.http.get<any>(fecthCountriesUrl);
  }

  updateATMConfiguration(config){
    const fupdateATMConfigurationUrl = `${environment.baseUrl}/api/v1/atm-config/update`;

    return this.http.put<any>(fupdateATMConfigurationUrl, config);
  }

  updateATMConfigurationStatus(config){
    const updateATMConfigurationStatusUrl = `${environment.baseUrl}/api/v1/atm-config/update`;

    return this.http.put<any>(updateATMConfigurationStatusUrl, config);
  }

  findATMConfigByATMId(id){
    const findATMConfigByATMIdUrl = `${environment.baseUrl}/api/v1/atm-config/${id}`;

    return this.http.get<any>(findATMConfigByATMIdUrl);
  }

  updateATMConfigStatus(config){
    const updateATMConfigStatusUrl = `${environment.baseUrl}/api/v1/atm-config/update_atm_status`;

    return this.http.put<any>(updateATMConfigStatusUrl, config);
  }

}
