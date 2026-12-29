import dayjs from 'dayjs';

export type Period = 'today' | 'days' | 'month' | 'months';
export const periods: { value: Period; label: string }[] = [
    { value: 'today', label: '今天' },
    { value: 'days', label: '近三天' },
    { value: 'month', label: '近一月' },
    { value: 'months', label: '近三月' },
];

/** Returns the preset's local start and exclusive next midnight relative to now. */
export function dateBounds(period: Period, now = dayjs()) {
    const today = now.startOf('day');
    let first = today;
    switch (period) {
        case 'today': break;
        case 'days': first = today.subtract(2, 'day'); break;
        case 'month': first = today.subtract(1, 'month'); break;
        case 'months': first = today.subtract(3, 'month'); break;
    }
    return { start: first.toISOString(), before: today.add(1, 'day').toISOString() };
}
