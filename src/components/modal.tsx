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
 * 统一弹窗风格：标题和底部操作区固定，内容区按需滚动。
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
            footer={footer ?? null}
            className="orbit-modal"
            classNames={{
                container: 'orbit-modal-container',
                body: 'orbit-modal-body',
                footer: 'orbit-modal-footer',
            }}
            closeIcon={<CloseOutlined />}
            title={
                <div className="pr-9">
                    <div className="text-sm font-medium leading-5 text-[#1c2438]">{title}</div>
                    {description && (
                        <p className="mt-1 text-xs font-normal leading-relaxed text-slate-500">
                            {description}
                        </p>
                    )}
                </div>
            }
            styles={{
                header: {
                    padding: '12px 16px',
                    marginBottom: 0,
                    borderRadius: 0,
                    borderLeft: '7px solid #339af0',
                    borderBottom: '1px solid #eaeaea',
                    background: '#f8f9fb',
                },
                container: {
                    padding: 0,
                    borderRadius: 8,
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                },
                mask: { background: 'rgba(55, 55, 55, 0.6)' },
            }}
        >
            {children}
        </AntModal>
    );
}
