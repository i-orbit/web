import type { ReactNode } from 'react';
import { CloseOutlined } from '@ant-design/icons';
import { Modal as AntModal } from 'antd';

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: 'sm' | 'md' | 'lg' | 'xl';
}

const WIDTHS: Record<NonNullable<ModalProps['width']>, number> = {
  sm: 480,
  md: 720,
  lg: 960,
  xl: 1200,
};

/**
 * 统一弹窗风格：浅灰标题栏 + 左侧主色竖条，操作按钮位于标题栏右上角。
 */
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
      maskClosable={false}
      width={WIDTHS[width]}
      onCancel={onClose}
      footer={null}
      style={{ top: 60 }}
      closeIcon={<CloseOutlined style={{ fontSize: 14, color: '#999' }} />}
      title={
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 pr-8">
          <div className="min-w-0">
            <div className="text-sm font-medium leading-5 text-[#1c2438]">{title}</div>
            {description && (
              <p className="mt-0.5 text-xs font-normal leading-relaxed text-[#999]">
                {description}
              </p>
            )}
          </div>
          {footer && (
            <div className="orbit-modal-header-actions flex shrink-0 items-center gap-2">
              {footer}
            </div>
          )}
        </div>
      }
      styles={{
        header: {
          padding: '7px 12px',
          marginBottom: 0,
          borderRadius: 0,
          borderLeft: '7px solid #339af0',
          borderBottom: '1px solid #eaeaea',
          background: '#f8f9fb',
        },
        body: { padding: '12px 16px' },
        container: {
          padding: 0,
          borderRadius: 3,
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        },
        mask: { background: 'rgba(55, 55, 55, 0.6)' },
      }}
    >
      {children}
    </AntModal>
  );
}
