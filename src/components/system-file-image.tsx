import { useEffect, useState } from 'react';
import { Image, Spin } from 'antd';
import { fetchSystemFile, isSystemFileId } from '@/services/system-file';

/** Returns a safe legacy HTTP image address when one is stored. */
function legacySource(value: string): string | undefined {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
    } catch {
        return undefined;
    }
}

/** Displays either an authenticated file-library image or a legacy HTTP image. */
export function SystemFileImage({ value, alt }: { value: string; alt: string }) {
    const [loaded, setLoaded] = useState<{ value: string; source?: string }>();
    const stored = isSystemFileId(value);

    useEffect(() => {
        if (!stored) return;
        const controller = new AbortController();
        let source: string | undefined;
        void fetchSystemFile(value, controller.signal).then((blob) => {
            if (controller.signal.aborted) return;
            source = URL.createObjectURL(blob);
            setLoaded({ value, source });
        }).catch(() => {
            if (!controller.signal.aborted) setLoaded({ value });
        });
        return () => {
            controller.abort();
            if (source) URL.revokeObjectURL(source);
        };
    }, [stored, value]);

    if (stored && loaded?.value !== value) return <Spin size="small" />;
    const source = stored ? loaded?.source : legacySource(value);
    return source ? (
        <Image src={source} alt={alt} referrerPolicy="no-referrer"
            className="max-h-80 w-auto object-contain" />
    ) : <span className="text-sm text-slate-500">图片加载失败</span>;
}
