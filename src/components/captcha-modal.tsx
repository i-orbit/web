import { useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import SliderCaptcha, { type CaptchaAnswer } from '@/components/slider-captcha';

interface CaptchaModalProps {
    open: boolean;
    onClose: () => void;
    onVerified: (answer: CaptchaAnswer) => void;
}

/**
 * 滑块验证码弹窗。拖动完成后自动关闭并把答案交给登录页。
 */
export default function CaptchaModal({ open, onClose, onVerified }: CaptchaModalProps) {
    const handleChange = useCallback(
        (answer: CaptchaAnswer | null) => {
            if (answer) {
                onVerified(answer);
            }
        },
        [onVerified],
    );

    useEffect(() => {
        if (!open) {
            return;
        }
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, onClose]);

    if (!open) {
        return null;
    }

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
            onMouseDown={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="captcha-dialog-title"
                className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
                onMouseDown={(event) => event.stopPropagation()}
            >
                <div className="mb-4 flex items-start justify-between gap-4">
                    <div>
                        <h3
                            id="captcha-dialog-title"
                            className="text-lg font-semibold text-gray-900"
                        >
                            安全验证
                        </h3>
                        <p className="mt-1 text-sm text-gray-500">
                            拖动拼图块，使其对齐背景中的缺口
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="关闭验证码"
                        autoFocus
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                    >
                        <svg
                            className="h-5 w-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </button>
                </div>

                <SliderCaptcha onChange={handleChange} />
            </div>
        </div>,
        document.body,
    );
}
