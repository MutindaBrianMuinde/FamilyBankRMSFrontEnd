import { Injectable, Inject, Renderer2, RendererFactory2 } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { BehaviorSubject } from 'rxjs';

export type ThemeMode = 'light' | 'dark';

const THEME_KEY = 'app-theme';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private renderer: Renderer2;
  private currentTheme = new BehaviorSubject<ThemeMode>('light');
  
  public theme$ = this.currentTheme.asObservable();
  
  constructor(
    @Inject(DOCUMENT) private document: Document,
    rendererFactory: RendererFactory2
  ) {
    this.renderer = rendererFactory.createRenderer(null, null);
    this.initializeTheme();
  }

  /**
   * Initialize theme from storage or system preference
   */
  private initializeTheme(): void {
    const savedTheme = sessionStorage.getItem(THEME_KEY) as ThemeMode | null;
    
    if (savedTheme) {
      this.setTheme(savedTheme);
    } else {
      // Check system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.setTheme(prefersDark ? 'dark' : 'light');
    }

    // Listen for system theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!sessionStorage.getItem(THEME_KEY)) {
        this.setTheme(e.matches ? 'dark' : 'light');
      }
    });
  }

  /**
   * Get the current theme
   */
  get isDarkMode(): boolean {
    return this.currentTheme.value === 'dark';
  }

  /**
   * Get current theme value
   */
  get currentThemeValue(): ThemeMode {
    return this.currentTheme.value;
  }

  /**
   * Toggle between light and dark mode
   */
  toggleTheme(): void {
    const newTheme: ThemeMode = this.currentTheme.value === 'light' ? 'dark' : 'light';
    this.setTheme(newTheme);
  }

  /**
   * Set a specific theme
   */
  setTheme(theme: ThemeMode): void {
    this.currentTheme.next(theme);
    sessionStorage.setItem(THEME_KEY, theme);
    this.applyTheme(theme);
  }

  /**
   * Apply theme classes and styles to the document
   */
  private applyTheme(theme: ThemeMode): void {
    const body = this.document.body;
    const html = this.document.documentElement;

    if (theme === 'dark') {
      // Add dark mode classes
      this.renderer.addClass(body, 'dark');
      this.renderer.addClass(body, 'dark-mode');
      this.renderer.addClass(html, 'dark');
      this.renderer.addClass(body, 'menu_dark');
      this.renderer.addClass(body, 'theme-black');
      this.renderer.addClass(body, 'dark-mode-text');
      
      // Remove light mode classes
      this.renderer.removeClass(body, 'light');
      this.renderer.removeClass(body, 'menu_light');
      this.renderer.removeClass(body, 'theme-white');
    } else {
      // Add light mode classes
      this.renderer.addClass(body, 'light');
      this.renderer.addClass(body, 'menu_light');
      this.renderer.addClass(body, 'theme-white');
      
      // Remove dark mode classes
      this.renderer.removeClass(body, 'dark');
      this.renderer.removeClass(body, 'dark-mode');
      this.renderer.removeClass(html, 'dark');
      this.renderer.removeClass(body, 'menu_dark');
      this.renderer.removeClass(body, 'theme-black');
      this.renderer.removeClass(body, 'dark-mode-text');
    }
  }
}
