import { Component, input } from '@angular/core';

@Component({
  selector: 'app-activity-timeline',
  templateUrl: './activity-timeline.html',
  styleUrl: './activity-timeline.scss',
})
export class ActivityTimeline {
  readonly entries = input.required<readonly { title: string; description: string }[]>();
}
