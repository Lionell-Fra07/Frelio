import type { ActivityItem, DeadlineItem } from '@/types/dashboard';

export const dashboardMetrics = [
  { label: 'Monthly earnings', value: '$8,450', note: '+12.8% from last month', icon: 'chart.bar' as const, tone: 'teal' as const },
  { label: 'Outstanding', value: '$2,180', note: '3 invoices awaiting', icon: 'doc.text' as const, tone: 'amber' as const },
  { label: 'Active projects', value: '6', note: '2 due this week', icon: 'briefcase' as const, tone: 'blue' as const },
  { label: 'Active clients', value: '8', note: 'Across 6 projects', icon: 'person.2' as const, tone: 'blue' as const },
];

export const recentActivity: ActivityItem[] = [
  { id: 'a1', title: 'Invoice paid', detail: 'Website redesign · Brightside Co.', time: '2h ago', tone: 'teal' },
  { id: 'a2', title: 'Task completed', detail: 'Final homepage concepts · Northstar', time: 'Yesterday', tone: 'blue' },
  { id: 'a3', title: 'New project started', detail: 'Brand identity · Studio Fern', time: 'Nov 28', tone: 'amber' },
];

export const upcomingDeadlines: DeadlineItem[] = [
  { id: 'd1', title: 'Homepage design review', client: 'Brightside Co.', due: 'Today', daysLeft: 0 },
  { id: 'd2', title: 'Brand guidelines delivery', client: 'Studio Fern', due: 'Dec 6', daysLeft: 3 },
  { id: 'd3', title: 'Mobile app wireframes', client: 'Northstar Labs', due: 'Dec 9', daysLeft: 6 },
];
