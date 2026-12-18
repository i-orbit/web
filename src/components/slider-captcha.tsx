import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent as ReactPointerEvent,
} from 'react';
import { showRequestError } from '@/services/request';
import { AUTHORIZATION_BASE_URL } from '@/services/oauth';

export interface CaptchaAnswer {
    id: string;
    x: number;
}

interface CaptchaChallenge {
    id: string;
    background: string;
    piece: string;
    width: number;
    height: number;
    pieceWidth: number;
    pieceHeight: number;
    pieceY: number;
    tolerance: number;
    expiresIn: number;
}

interface SliderCaptchaProps {
    onChange: (answer: CaptchaAnswer | null) => void;
    disabled?: boolean;
}

const HANDLE_SIZE = 48;

/**
 * 滑块拼图验证码：拖动拼图块对齐背景缺口，松手后回传滑块位置。
 */
export default function SliderCaptcha({ onChange, disabled = false }: SliderCaptchaProps) {
    const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null);
    const [ratio, setRatio] = useState(0);
    const [dragging, setDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const trackRef = useRef<HTMLDivElement>(null);
    const started = useRef(false);

    const loadChallenge = useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        setRatio(0);
        onChange(null);
        try {
            const response = await fetch(`${AUTHORIZATION_BASE_URL}/captcha?t=${Date.now()}`, {
                cache: 'no-store',
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) {
                const problem = await response.json().catch(() => null) as
                    { message?: string; detail?: string; title?: string } | null;
                throw new Error(problem?.message || problem?.detail || problem?.title || `验证码加载失败 (${response.status})`);
            }
            setChallenge((await response.json()) as CaptchaChallenge);
        } catch (loadError) {
            setChallenge(null);
            setLoadFailed(true);
            showRequestError(loadError instanceof Error ? loadError : new Error('验证码加载失败'));
        } finally {
            setLoading(false);
        }
    }, [onChange]);

    useEffect(() => {
        if (started.current) {
            return;
        }
        started.current = true;
        void loadChallenge();
    }, [loadChallenge]);

    const maxOffset = challenge ? challenge.width - challenge.pieceWidth : 0;

    const updateRatio = useCallback((clientX: number): number => {
        const rect = trackRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0) {
            return 0;
        }
        const next = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        setRatio(next);
        return next;
    }, []);

    const submitPosition = useCallback(
        (value: number) => {
            if (!challenge) {
                return;
            }
            onChange({
                id: challenge.id,
                x: Math.round(value * (challenge.width - challenge.pieceWidth)),
            });
        },
        [challenge, onChange],
    );

    const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (disabled || !challenge) {
            return;
        }
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
        updateRatio(event.clientX);
    };

    const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!dragging || disabled) {
            return;
        }
        updateRatio(event.clientX);
    };

    const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!dragging) {
            return;
        }
        const finalRatio = updateRatio(event.clientX);
        setDragging(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        submitPosition(finalRatio);
    };

    const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (!challenge || disabled) {
            return;
        }
        let next = ratio;
        if (event.key === 'ArrowLeft') {
            next = Math.max(0, ratio - 0.02);
        } else if (event.key === 'ArrowRight') {
            next = Math.min(1, ratio + 0.02);
        } else {
            return;
        }
        event.preventDefault();
        setRatio(next);
        submitPosition(next);
    };

    const pieceLeftPercent =
        challenge && challenge.width > 0
            ? ratio * ((challenge.width - challenge.pieceWidth) / challenge.width) * 100
            : 0;
    const pieceWidthPercent =
        challenge && challenge.width > 0 ? (challenge.pieceWidth / challenge.width) * 100 : 0;
    const pieceTopPercent =
        challenge && challenge.height > 0 ? (challenge.pieceY / challenge.height) * 100 : 0;

    return (
        <div className="space-y-3">
            <div className="relative overflow-hidden rounded-md border border-gray-200 bg-gray-50">
                {challenge ? (
                    <>
                        <img
                            src={challenge.background}
                            alt="验证码背景"
                            className="block w-full select-none"
                            draggable={false}
                        />
                        <img
                            src={challenge.piece}
                            alt="拼图块"
                            className="pointer-events-none absolute select-none rounded-sm shadow-md"
                            draggable={false}
                            style={{
                                left: `${pieceLeftPercent}%`,
                                top: `${pieceTopPercent}%`,
                                width: `${pieceWidthPercent}%`,
                            }}
                        />
                    </>
                ) : (
                    <div className="flex h-40 items-center justify-center px-4 text-center text-sm text-gray-400">
                        {loadFailed ? '验证码加载失败' : '验证码加载中...'}
                    </div>
                )}
            </div>

            <div
                ref={trackRef}
                role="slider"
                aria-label="滑块验证码"
                aria-valuemin={0}
                aria-valuemax={maxOffset}
                aria-valuenow={Math.round(ratio * maxOffset)}
                aria-disabled={disabled || !challenge}
                tabIndex={0}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onKeyDown={handleKeyDown}
                className={`relative h-10 w-full touch-none select-none overflow-hidden rounded-full bg-gray-100 ring-1 ring-gray-200 transition-opacity ${
                    disabled || !challenge ? 'opacity-60' : 'cursor-pointer'
                }`}
            >
                <div
                    className="absolute inset-y-0 left-0 bg-primary-100"
                    style={{ width: `${ratio * 100}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-xs text-gray-400">
                    向右拖动滑块完成拼图
                </span>
                <div
                    className="absolute top-1/2 flex h-9 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-primary-500 text-white shadow-md"
                    style={{ left: `calc(${ratio * 100}% - ${ratio * HANDLE_SIZE}px)` }}
                >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 5l7 7-7 7"
                        />
                    </svg>
                </div>
            </div>

            <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">
                    {challenge ? `拼图有效时间 ${challenge.expiresIn} 秒` : ''}
                </span>
                <button
                    type="button"
                    onClick={() => void loadChallenge()}
                    disabled={loading}
                    className="cursor-pointer font-medium text-primary-600 transition-colors hover:text-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    刷新验证码
                </button>
            </div>
        </div>
    );
}
