import { useEffect, useState } from 'react';
import { dictionaryApi } from '@/services/dictionary';

/** Returns selectable business types and a label lookup that preserves unknown codes. */
export function useBusinessTypes() {
    const [labels, setLabels] = useState(new Map<string, string>());

    useEffect(() => {
        let active = true;
        void dictionaryApi.category('BUSINESS_TYPE').then(category => {
            if (!active || category.status !== 1) return;
            const items = (category.items ?? []).map(node => node.target);
            setLabels(new Map(items.filter(item => item.status === 1 && !item.tenantId)
                .map(item => [item.code, item.name])));
        }).catch(() => {
            // Records remain readable while the dictionary service is unavailable.
        });
        return () => { active = false; };
    }, []);

    return {
        options: Array.from(labels, ([value, label]) => ({ value, label })),
        label: (code: string) => labels.get(code) ?? code,
    };
}
