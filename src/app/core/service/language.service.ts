import { Injectable, Inject } from "@angular/core";
import { TranslateService } from "@ngx-translate/core";
import { DOCUMENT } from '@angular/common';

@Injectable({
  providedIn: "root",
})
export class LanguageService {
  public languages: string[] = ["en", "fr"];

  constructor(
    public translate: TranslateService,
    @Inject(DOCUMENT) private document: Document
  ) {
    let browserLang;
    translate.addLangs(this.languages);

    if (sessionStorage.getItem("lang")) {
      browserLang = sessionStorage.getItem("lang");
    } else {
      browserLang = translate.getBrowserLang();
    }
    this.setLanguage(browserLang.match(/en|fr/) ? browserLang : "en");
  }

  public setLanguage(lang: string) {
    this.translate.use(lang);
    sessionStorage.setItem("lang", lang);
    
    // Update the HTML lang attribute
    this.document.documentElement.lang = lang;
    
    // Dispatch custom event to notify about language change
    window.dispatchEvent(new CustomEvent('languageChange', { detail: lang }));
  }

  public getCurrentLanguage(): string {
    return sessionStorage.getItem("lang") || 'en';
  }
}