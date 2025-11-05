import { ErrorHandler, NgModule, LOCALE_ID } from "@angular/core";
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import localeEn from '@angular/common/locales/en';
import { DateAdapter, MAT_DATE_FORMATS, MAT_DATE_LOCALE, MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';

// Register the locales
registerLocaleData(localeFr);
registerLocaleData(localeEn);

import { CoreModule } from "./core/core.module";
import { SharedModule } from "./shared/shared.module";

import { BrowserModule } from "@angular/platform-browser";
import { BrowserAnimationsModule } from "@angular/platform-browser/animations";
import { AppRoutingModule } from "./app-routing.module";
import { AppComponent } from "./app.component";
import { HeaderComponent } from "./layout/header/header.component";
import { PageLoaderComponent } from "./layout/page-loader/page-loader.component";
import { SidebarComponent } from "./layout/sidebar/sidebar.component";
import { RightSidebarComponent } from "./layout/right-sidebar/right-sidebar.component";
import { AuthLayoutComponent } from "./layout/app-layout/auth-layout/auth-layout.component";
import { MainLayoutComponent } from "./layout/app-layout/main-layout/main-layout.component";
import { fakeBackendProvider } from "./core/interceptor/fake-backend";
import { ErrorInterceptor } from "./core/interceptor/error.interceptor";
import { JwtInterceptor } from "./core/interceptor/jwt.interceptor";
import { LocationStrategy, HashLocationStrategy } from "@angular/common";
// import {
//   PerfectScrollbarModule,
//   PERFECT_SCROLLBAR_CONFIG,
//   PerfectScrollbarConfigInterface,
// } from "ngx-perfect-scrollbar";
import { TranslateModule, TranslateLoader } from "@ngx-translate/core";
import { TranslateHttpLoader } from "@ngx-translate/http-loader";
import { ClickOutsideModule } from "ng-click-outside";
import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, HttpClientModule, withInterceptorsFromDi } from "@angular/common/http";

import { BnNgIdleService } from "bn-ng-idle";
import { GlobalErrorHandlerService } from "./shared/services/global-error-handler.service";
import { MainDashboardComponent } from "./layout/app-layout/main-layout/main-dashboard/main-dashboard.component";
import { LanguageService } from "./core/service/language.service";
import { CustomDateAdapter, APP_DATE_FORMATS } from "./shared/functions/customdateadapter";

// const DEFAULT_PERFECT_SCROLLBAR_CONFIG: PerfectScrollbarConfigInterface = {
//   suppressScrollX: true,
//   wheelPropagation: false,
// };

export function createTranslateLoader(http: HttpClient): any {
    return new TranslateHttpLoader(http, "assets/i18n/", ".json");
}

@NgModule({
    declarations: [
        AppComponent,
        HeaderComponent,
        HttpClientModule,
        PageLoaderComponent,
        SidebarComponent,
        RightSidebarComponent,
        AuthLayoutComponent,
        MainLayoutComponent,
        MainDashboardComponent,
    ],
    bootstrap: [AppComponent], imports: [BrowserModule, 
        BrowserAnimationsModule,
        AppRoutingModule,
        // PerfectScrollbarModule,
        ClickOutsideModule,
        MatDatepickerModule,
        MatNativeDateModule,
        TranslateModule.forRoot({
            loader: {
                provide: TranslateLoader,
                useFactory: createTranslateLoader,
                deps: [HttpClient],
            },
        }),
        // core & shared
        CoreModule,
        SharedModule], providers: [
            { provide: LocationStrategy, useClass: HashLocationStrategy },
            // {
            //     provide: PERFECT_SCROLLBAR_CONFIG,
            //     useValue: DEFAULT_PERFECT_SCROLLBAR_CONFIG,
            // },
            { provide: ErrorHandler, useClass: GlobalErrorHandlerService },
            { provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true },
            { provide: HTTP_INTERCEPTORS, useClass: ErrorInterceptor, multi: true },
            {
                provide: LOCALE_ID,
                useFactory: (languageService: LanguageService) => {
                    return sessionStorage.getItem('lang') || 'en';
                },
                deps: [LanguageService]
            },
            { provide: MAT_DATE_LOCALE, useExisting: LOCALE_ID },
            {
                provide: DateAdapter,
                useClass: CustomDateAdapter,
                deps: [MAT_DATE_LOCALE]
            },
            {
                provide: MAT_DATE_FORMATS,
                useValue: APP_DATE_FORMATS
            },
            fakeBackendProvider,
            BnNgIdleService,
            provideHttpClient(withInterceptorsFromDi()),
        ]
})
export class AppModule { }
