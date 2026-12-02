import { Component, input } from '@angular/core';

@Component({
  selector: 'app-alert',
  templateUrl: './alert.html',
  styleUrl: './alert.scss',
})
export class Alert {
  readonly message = input.required<string>();
  readonly variant = input<'error' | 'success'>('error');
}
