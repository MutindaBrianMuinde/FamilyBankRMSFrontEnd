import { ErrorHandler, NgModule, LOCALE_ID, isDevMode } from '@angular/core';
import { provideZard } from '@/shared/core';
import { CommonModule } from '@angular/common';  // ← ADDED for ngClass/ngStyle
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import localeEn from '@angular/common/locales/en';
import { HTTP_INTERCEPTORS } from '@angular/common/http';  // ← ADDED
import {
  DateAdapter,
  MAT_DATE_FORMATS,
  MAT_DATE_LOCALE,
  MatNativeDateModule,
} from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { DragDropModule} from '@angular/cdk/drag-drop';
// Register locales
registerLocaleData(localeFr);
registerLocaleData(localeEn);

// Core/Shared
import { CoreModule } from './core/core.module';
import { SharedModule } from './shared/shared.module';

// Browser/Routing
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';

// Layout Components (DECLARED HERE)
import { HeaderComponent } from './layout/header/header.component';
import { PageLoaderComponent } from './layout/page-loader/page-loader.component';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { RightSidebarComponent } from './layout/right-sidebar/right-sidebar.component';
import { AuthLayoutComponent } from './layout/app-layout/auth-layout/auth-layout.component';
import { MainLayoutComponent } from './layout/app-layout/main-layout/main-layout.component';
import { MainDashboardComponent } from './layout/app-layout/main-layout/main-dashboard/main-dashboard.component';

// Interceptors & Services
import { fakeBackendProvider } from './core/interceptor/fake-backend';
import { JwtInterceptor } from './core/interceptor/jwt.interceptor';
import { LocationStrategy, HashLocationStrategy } from '@angular/common';
import { TranslateModule, TranslateLoader } from '@ngx-translate/core';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';
import { ClickOutsideModule } from 'ng-click-outside';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { BnNgIdleService } from 'bn-ng-idle';
import { GlobalErrorHandlerService } from './shared/services/global-error-handler.service';
import { LanguageService } from './core/service/language.service';
import { CustomDateAdapter, APP_DATE_FORMATS } from './shared/functions/customdateadapter';

// NG-Bootstrap
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';

// CORRECT FEATHER ICONS
import { FeatherModule } from 'angular-feather';
import { Menu, Settings, LogOut, Maximize, Key, Home, Bell, BellOff, CheckCircle, UserCheck, Info, X, ArrowLeft } from 'angular-feather/icons';
const icons = { Menu, Settings, LogOut, Maximize, Key, Home, Bell, BellOff, CheckCircle, UserCheck, Info, X, ArrowLeft };

// ALL MATERIAL MODULES
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NgIdleModule } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentsModule } from "./shared/components/components.module";
import { ServiceWorkerModule } from '@angular/service-worker';

import { ToastrModule } from 'ngx-toastr';
import { AppToastComponent } from './shared/components/app-toast/app-toast.component';

// Rive runtime — self-host the WASM so a strict CSP doesn't block the CDN fetch.
import { provideRiveRuntime } from '@grandgular/rive-angular-webgl2';

export function createTranslateLoader(http: HttpClient) {
  return new TranslateHttpLoader(http, 'assets/i18n/', '.json');
}

@NgModule({
  declarations: [
    AppComponent,
    HeaderComponent,
    PageLoaderComponent,           // ← <app-page-loader>
    SidebarComponent,              // ← <app-sidebar>
    RightSidebarComponent,         // ← <app-right-sidebar>
    AuthLayoutComponent,
    MainLayoutComponent,
    MainDashboardComponent,
  ],
  imports: [
    BrowserModule,
    CommonModule, // ← ngClass/ngStyle FIXED
    BrowserAnimationsModule,
    AppRoutingModule, // ← RouterModule included here
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    // Material
    MatDatepickerModule,
    MatNativeDateModule,
    MatIconModule,
    MatCardModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatSlideToggleModule,
    MatTooltipModule,
    // 3rd Party
    NgbModule, // ← ngbCollapse FIXED
    ClickOutsideModule,
    // Feather Icons (CORRECT SYNTAX)
    FeatherModule.pick(icons),
    TranslateModule.forRoot({
        loader: {
            provide: TranslateLoader,
            useFactory: createTranslateLoader,
            deps: [HttpClient],
        },
    }),
    ToastrModule.forRoot({
      toastComponent: AppToastComponent,   // custom card: coloured icon, no progress bar
      positionClass: 'toast-top-right',
      newestOnTop: true,          // new toasts appear on top and push older ones down
      preventDuplicates: false,
      closeButton: false,
      progressBar: false,
      tapToDismiss: true,
    }),
    CoreModule,
    SharedModule,
    NgIdleModule.forRoot(),
    NgIdleKeepaliveModule.forRoot(),
    ComponentsModule,
    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: !isDevMode(),
      // Register the ServiceWorker as soon as the application is stable
      // or after 30 seconds (whichever comes first).
      registrationStrategy: 'registerWhenStable:30000'
    })
],
  providers: [
    provideZard(),
    { provide: LocationStrategy, useClass: HashLocationStrategy },
    { provide: ErrorHandler, useClass: GlobalErrorHandlerService },
    { provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true },    // ← FIXED
    {
      provide: LOCALE_ID,
      useFactory: (ls: LanguageService) => sessionStorage.getItem('lang') || 'en',
      deps: [LanguageService],
    },
    { provide: MAT_DATE_LOCALE, useExisting: LOCALE_ID },
    { provide: DateAdapter, useClass: CustomDateAdapter, deps: [MAT_DATE_LOCALE] },
    { provide: MAT_DATE_FORMATS, useValue: APP_DATE_FORMATS },
    fakeBackendProvider,
    BnNgIdleService,
    // Load the Rive WASM from our own origin (copied to assets/rive by angular.json)
    // instead of the default unpkg/jsdelivr CDN, which CSP blocks.
    provideRiveRuntime({ wasmUrl: 'assets/rive/rive.wasm' }),
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}