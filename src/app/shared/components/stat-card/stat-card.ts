import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { LoadingState } from '../loading-state/loading-state';
import { StatusBadge } from '../status-badge/status-badge';
import { FeedbackTone } from '../feedback-tone';

@Component({
  selector: 'app-stat-card',
  imports: [DecimalPipe, LoadingState, StatusBadge],
  templateUrl: './stat-card.html',
  styleUrl: './stat-card.scss',
})
export class StatCard {
  readonly label = input.required<string>();
  readonly supportingText = input('');
  readonly icon = input('');
  readonly value = input<number | string | null>();
  readonly tone = input<FeedbackTone>();
  readonly format = input<string>();
}
