import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal } from 'antd';

interface ConfirmDialogProps {
    open: boolean;
    title: string;
    message: ReactNode;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel: () => void;
}

/**
 * Renders the confirmation dialog with the supplied copy and action callbacks.
 */
export default function ConfirmDialog({
    open,
    title,
    message,
    confirmText = '确定',
    cancelText = '取消',
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    return (
        <Modal
            className="orbit-confirm-dialog"
            open={open}
            title={title}
            mask={{ closable: false }}
            onCancel={onCancel}
            footer={
                <>
                    <button
                        type="button"
                        onClick={onCancel}
                        className="cursor-pointer rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50"
                    >
                        {cancelText}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        autoFocus
                        className="cursor-pointer rounded-xl bg-primary-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(51,154,240,0.2)] transition-colors hover:bg-primary-600"
                    >
                        {confirmText}
                    </button>
                </>
            }
        >
            <p className="text-sm leading-relaxed text-gray-600">{message}</p>
        </Modal>
    );
}

/** Returns a confirmation prompt and its dialog. The prompt resolves to true on approval. */
export function useConfirmDialog() {
    const [prompt, setPrompt] = useState<{ title: string; message: string }>();
    const pending = useRef<((approved: boolean) => void) | null>(null);

    useEffect(() => () => {
        pending.current?.(false);
        pending.current = null;
    }, []);

    /** Opens a prompt with the given title and message and resolves with the user's decision. */
    function confirm(title: string, message: string): Promise<boolean> {
        if (pending.current) return Promise.resolve(false);
        return new Promise((resolve) => {
            pending.current = resolve;
            setPrompt({ title, message });
        });
    }

    /** Closes the prompt and resolves the pending request with the given decision. */
    function settle(approved: boolean): void {
        const resolve = pending.current;
        pending.current = null;
        setPrompt(undefined);
        resolve?.(approved);
    }

    return {
        confirm,
        dialog: (
            <ConfirmDialog
                open={Boolean(prompt)}
                title={prompt?.title ?? ''}
                message={prompt?.message}
                onConfirm={() => settle(true)}
                onCancel={() => settle(false)}
            />
        ),
    };
}
