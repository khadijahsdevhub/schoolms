import { Component, computed, input, signal } from '@angular/core';

@Component({
  selector: 'app-metric-bars',
  templateUrl: './metric-bars.html',
  styleUrl: './metric-bars.scss',
})
export class MetricBars {
  readonly items = input.required<readonly { label: string; value: number }[]>();
  readonly axisLabel = input('');
  readonly previewLimit = input<number>();
  protected readonly expanded = signal(false);
  protected readonly canExpand = computed(() => {
    const limit = this.previewLimit();
    return limit !== undefined && this.items().length > limit;
  });
  protected readonly visibleItems = computed(() =>
    this.canExpand() && !this.expanded() ? this.items().slice(0, this.previewLimit()) : this.items(),
  );
  protected readonly step = computed(() =>
    Math.max(1, Math.ceil(this.items().reduce((max, item) => Math.max(max, item.value), 0) / 4)),
  );
  protected readonly max = computed(() => this.step() * 4);
  protected readonly ticks = computed(() => [0, 1, 2, 3, 4].map(index => index * this.step()));
}
