import type { ReactNode } from 'react';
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
 * 通用确认弹窗，替代 window.confirm，保持与系统弹窗一致的视觉风格。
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
            open={open}
            title={title}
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
