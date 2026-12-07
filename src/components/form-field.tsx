import type { ReactNode } from 'react';

export const inputClassName =
    'w-full rounded-[3px] border border-[#eaeaea] bg-white px-2 py-[5px] text-[13px] leading-5 text-[#495060] outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:bg-gray-100';

export const buttonPrimaryClassName =
    'cursor-pointer rounded-[3px] bg-primary-600 px-3 py-1 text-[13px] font-normal text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60';

export const buttonSecondaryClassName =
    'cursor-pointer rounded-[3px] border border-[#dcdee2] bg-white px-3 py-1 text-[13px] font-normal text-[#515a6e] transition-colors hover:border-primary-400 hover:text-primary-600 disabled:cursor-not-allowed disabled:opacity-60';

export const buttonDangerClassName =
    'cursor-pointer rounded-[3px] border border-red-200 bg-white px-3 py-1 text-[13px] font-normal text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60';

export const buttonLinkClassName =
    'cursor-pointer text-[13px] font-normal text-primary-600 transition-colors hover:text-primary-500 disabled:cursor-not-allowed disabled:opacity-60';

interface FieldProps {
    label: string;
    required?: boolean;
    hint?: string;
    children: ReactNode;
}

export function Field({ label, required, hint, children }: FieldProps) {
    return (
        <label className="block">
            <span className="mb-1 block text-xs font-normal text-[#666]">
                {label}
                {required && <span className="ml-0.5 text-red-500">*</span>}
            </span>
            {children}
            {hint && <span className="mt-1 block text-xs text-[#999]">{hint}</span>}
        </label>
    );
}

export function StatusBadge({ status }: { status: number }) {
    return (
        <span
            className={`inline-flex rounded-[2px] px-1.5 text-[11px] leading-4 font-normal ${
                status === 1 ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'
            }`}
        >
            {status === 1 ? '启用' : '禁用'}
        </span>
    );
}
