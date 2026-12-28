import dayjs, { type Dayjs } from 'dayjs';

export type Period = 'all' | 'today' | 'yesterday' | 'days' | 'months' | 'custom';
export type Range = [Dayjs, Dayjs];
export const periods: { value: Period; label: string }[] = [
    { value: 'all', label: '全部日期' }, { value: 'today', label: '今天' },
    { value: 'yesterday', label: '昨天' }, { value: 'days', label: '近三天' },
    { value: 'months', label: '近三月' }, { value: 'custom', label: '自定义' },
];

/** Converts a preset or inclusive local date pair to a half-open interval of instants. */
export function dateBounds(period: Period, range: Range | null, now = dayjs()) {
    const today = now.startOf('day');
    let first = today;
    let last = today;
    switch (period) {
        case 'all': return {};
        case 'today': break;
        case 'yesterday': first = last = today.subtract(1, 'day'); break;
        case 'days': first = today.subtract(2, 'day'); break;
        case 'months': first = today.subtract(3, 'month'); break;
        case 'custom':
            if (!range) return {};
            [first, last] = range;
    }
    return { start: first.startOf('day').toISOString(), before: last.startOf('day').add(1, 'day').toISOString() };
}
