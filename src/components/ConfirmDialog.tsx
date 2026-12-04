import type { ReactNode } from 'react';
import Modal from '@/components/Modal';
import { buttonPrimaryClassName, buttonSecondaryClassName } from '@/components/FormField';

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
      width="sm"
      onClose={onCancel}
      footer={
        <>
          <button type="button" onClick={onCancel} className={buttonSecondaryClassName}>
            {cancelText}
          </button>
          <button type="button" onClick={onConfirm} autoFocus className={buttonPrimaryClassName}>
            {confirmText}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-gray-600">{message}</p>
    </Modal>
  );
}
