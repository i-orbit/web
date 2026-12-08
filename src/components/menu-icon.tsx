import { useState } from 'react';

interface MenuIconProps {
    value?: string | null;
    fallback?: string;
}

function getImageSource(value: string) {
    if (/^<svg(?=[\s>])[\s\S]*<\/svg\s*>$/i.test(value)) {
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`;
    }

    if (
        /^(?:https?:\/\/|data:image\/[\w.+-]+[;,]|\/(?!\/))/i.test(value) ||
        /^(?:\.\.?\/)*[\w/.-]+\.(?:png|jpe?g|gif|webp|avif|ico|svg)(?:[?#].*)?$/i.test(value)
    ) {
        return value;
    }

    return undefined;
}

export default function MenuIcon({ value, fallback }: MenuIconProps) {
    const icon = value?.trim() ?? '';
    const src = getImageSource(icon);
    const [failedSrc, setFailedSrc] = useState<string>();

    if (src) {
        return src === failedSrc ? (
            <span aria-hidden="true">{fallback}</span>
        ) : (
            <img
                src={src}
                alt=""
                className="inline-block size-4 object-contain align-middle"
                referrerPolicy="no-referrer"
                onError={() => setFailedSrc(src)}
            />
        );
    }

    return <span aria-hidden="true">{icon || fallback}</span>;
}
