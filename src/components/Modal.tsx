import type { ReactNode } from 'react';
import { Modal as AntModal } from 'antd';

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: 'md' | 'lg' | 'xl';
}

const WIDTHS: Record<NonNullable<ModalProps['width']>, number> = {
  md: 520,
  lg: 720,
  xl: 960,
};

export default function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  width = 'md',
}: ModalProps) {
  return (
    <AntModal
      open={open}
      centered
      maskClosable={false}
      width={WIDTHS[width]}
      onCancel={onClose}
      footer={null}
      title={
        <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
          <div className="min-w-0">
            <div className="text-base font-semibold text-slate-900">{title}</div>
            {description && (
              <p className="mt-0.5 text-xs font-normal leading-relaxed text-slate-500">
                {description}
              </p>
            )}
          </div>
          {footer && <div className="modal-header-actions flex shrink-0 items-center gap-2">{footer}</div>}
        </div>
      }
      styles={{
        header: {
          padding: '12px 20px',
          marginBottom: 0,
          borderBottom: '1px solid #e2e8f0',
          background: '#f1f5f9',
        },
        body: { padding: '16px 20px 20px' },
      }}
    >
      {children}
    </AntModal>
  );
}
