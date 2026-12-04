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
      footer={footer ? <div className="flex justify-end gap-3">{footer}</div> : null}
      title={
        <div>
          <div className="text-base font-semibold text-slate-900">{title}</div>
          {description && (
            <p className="mt-1 text-xs font-normal leading-relaxed text-slate-500">{description}</p>
          )}
        </div>
      }
      styles={{ body: { paddingTop: 16 } }}
    >
      {children}
    </AntModal>
  );
}
