import { Component, input } from '@angular/core';
import { FeedbackTone } from '../feedback-tone';

@Component({
  selector: 'app-status-badge',
  templateUrl: './status-badge.html',
  styleUrl: './status-badge.scss',
})
export class StatusBadge {
  readonly label = input.required<string>();
  readonly tone = input<FeedbackTone>('neutral');
}
