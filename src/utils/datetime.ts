function pad(value: number): string {
    return String(value).padStart(2, '0');
}

/**
 * ISO 时间转为 datetime-local 输入框使用的本地时间字符串。
 */
export function toLocalInput(iso: string | null): string {
    if (!iso) {
        return '';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
        return '';
    }
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
        date.getHours(),
    )}:${pad(date.getMinutes())}`;
}

/**
 * datetime-local 输入框的值转为 ISO 时间字符串。
 */
export function fromLocalInput(value: string): string | null {
    if (!value) {
        return null;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
