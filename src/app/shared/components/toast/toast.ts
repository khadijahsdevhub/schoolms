import { Component, input, output } from '@angular/core';
import { Alert } from '../alert/alert';

@Component({
  selector: 'app-toast',
  imports: [Alert],
  templateUrl: './toast.html',
  styleUrl: './toast.scss',
})
export class Toast {
  readonly message = input.required<string>();
  readonly variant = input<'success' | 'error'>('success');
  readonly dismissed = output<void>();
}
