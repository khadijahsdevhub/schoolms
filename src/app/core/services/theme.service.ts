import { DOCUMENT, Inject, Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly selection = signal<'light' | 'dark'>('light');
  readonly theme = this.selection.asReadonly();

  constructor(@Inject(DOCUMENT) private readonly document: Document) {}

  initialize(): void {
    try {
      if (this.document.defaultView?.localStorage.getItem('campusflow-theme') === 'dark') {
        this.selection.set('dark');
      }
    } catch {
      // Storage can be unavailable in restricted browsing contexts.
    }
    this.apply();
  }

  toggle(): void {
    this.setTheme(this.theme() === 'dark' ? 'light' : 'dark');
  }

  setTheme(theme: 'light' | 'dark'): void {
    this.selection.set(theme);
    this.apply();
    try {
      this.document.defaultView?.localStorage.setItem('campusflow-theme', this.theme());
    } catch {
      // Keep the selected theme for this session when storage is unavailable.
    }
  }

  private apply(): void {
    this.document.documentElement.dataset['theme'] = this.theme();
  }
}
