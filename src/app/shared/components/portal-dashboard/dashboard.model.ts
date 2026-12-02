export interface CalendarEntry {
  title: string;
  start: string;
  end: string;
  dateOnly?: boolean;
}

export interface DashboardMetric {
  label: string;
  icon: string;
  value: number | null | undefined;
  format?: string;
}
