import { Injectable } from '@angular/core';
import { User } from "../models/user";
import { json } from 'stream/consumers';

const TOKEN_KEY = 'auth-token';
const REFRESH_TOKEN_KEY = 'refresh-token';
const USER_KEY = 'auth-user';
const USER_ACCESS_POLICIES = 'user-access-policies';

@Injectable({
  providedIn: 'root'
})
export class TokenStorageService {

  constructor() { }


  public savePolicies(policies: any[]): void {
    window.sessionStorage.removeItem(USER_ACCESS_POLICIES);
    window.sessionStorage.setItem(USER_ACCESS_POLICIES, JSON.stringify(policies));
  }

  public getPolicies(): any[] {
    const policies = window.sessionStorage.getItem(USER_ACCESS_POLICIES);
    if (policies) {
      return JSON.parse(policies);
    }

    return [];
  }

  public saveTokenDetails(tokenDetails: any): void {

    const normalizeDate = (dateString: string): number => {
      // Replace EAT with UTC+3 offset
      const fixed = dateString.replace('EAT', '+0300');

      return Math.floor(new Date(fixed).getTime() / 1000);
    };

    const normalizedToken = {
      iat: normalizeDate(tokenDetails.iat),
      expat: normalizeDate(tokenDetails.expat),
      // Recorded on the client clock so elapsed time can be computed without
      // relying on the client clock being in sync with the server's absolute epoch.
      clientSaveTime: Math.floor(Date.now() / 1000),
    };

    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.setItem(TOKEN_KEY, JSON.stringify(normalizedToken));
  }

  public getTokenDetails(): any | null {
    return JSON.parse(window.sessionStorage.getItem(TOKEN_KEY))
  }

  public decodeJWT(): any {
    const token = this.getTokenDetails();
    if (!token) {
      return null;
    }
    try {
      const payload = token.split('.')[1];
      return JSON.parse(atob(payload));
    } catch (error) {
      console.error('Error decoding JWT:', error);
      return null;
    }
  }

  public saveRefreshToken(token: string): void {
    window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    window.sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
  }

  public getRefreshToken(): string | null {
    return window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
  }

  isLoggedIn(): boolean {
    return !!window.sessionStorage.getItem(TOKEN_KEY);
  }

  public saveUser(user: User): void {
    window.sessionStorage.removeItem(USER_KEY);
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  public getUser(): User {
    const user = window.sessionStorage.getItem(USER_KEY);
    if (user) {
      return JSON.parse(user);
    }

    return {};
  }
}
