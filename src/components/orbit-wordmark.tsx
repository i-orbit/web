import { useId } from 'react';

export interface OrbitWordmarkProps {
    className?: string;
    theme?: 'dark' | 'light' | 'auto';
}

export default function OrbitWordmark({ className, theme = 'dark' }: OrbitWordmarkProps) {
    const id = useId().replace(/:/g, '');
    const gradientId = `${id}-gradient`;

    return (
        <svg
            viewBox="0 0 330 78"
            role="img"
            aria-label="Orbit"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`orbit-wordmark ${className ?? ''}`}
            data-theme={theme}
        >
            <style>{`
        .orbit-wordmark {
          --logo-start: #ffffff;
          --logo-middle: #e7f5ff;
          --logo-end: #74c0fc;
        }

        .orbit-wordmark[data-theme="light"] {
          --logo-start: #1864ab;
          --logo-middle: #228be6;
          --logo-end: #4dabf7;
        }

        @media (prefers-color-scheme: light) {
          .orbit-wordmark[data-theme="auto"] {
            --logo-start: #1864ab;
            --logo-middle: #228be6;
            --logo-end: #4dabf7;
          }
        }

        @media (prefers-color-scheme: dark) {
          .orbit-wordmark[data-theme="auto"] {
            --logo-start: #ffffff;
            --logo-middle: #e7f5ff;
            --logo-end: #74c0fc;
          }
        }

        .orbit-wordmark .orbit-symbol {
          animation: orbit-float 6s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: center;
        }

        .orbit-wordmark .orbit-star {
          animation: orbit-pulse 3s ease-in-out infinite;
          transform-box: fill-box;
          transform-origin: center;
        }

        @keyframes orbit-float {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-1px);
          }
        }

        @keyframes orbit-pulse {
          0%, 100% {
            opacity: 0.75;
            transform: scale(0.92);
          }
          50% {
            opacity: 1;
            transform: scale(1.08);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .orbit-wordmark .orbit-symbol,
          .orbit-wordmark .orbit-star {
            animation: none;
          }
        }
      `}</style>

            <defs>
                <linearGradient
                    id={gradientId}
                    x1="0"
                    y1="0"
                    x2="330"
                    y2="78"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0" stopColor="var(--logo-start)" />
                    <stop offset="0.52" stopColor="var(--logo-middle)" />
                    <stop offset="1" stopColor="var(--logo-end)" />
                </linearGradient>
            </defs>

            {/* Independent Orbit symbol */}
            <g
                className="orbit-symbol"
                transform="translate(4 5)"
                stroke={`url(#${gradientId})`}
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            >
                {/* Outer orbital curve */}
                <path
                    d="
          M42 5
          C24 2 8 15 8 34
          C8 51 21 64 38 64
          C53 64 65 53 67 39
        "
                />

                {/* Inner orbital curve */}
                <path
                    d="
          M18 52
          C28 59 43 57 52 48
          C61 39 62 25 55 16
        "
                />

                {/* Central trajectory */}
                <path
                    d="
          M21 28
          C29 18 43 17 51 25
        "
                />

                {/* Satellite */}
                <circle
                    className="orbit-star"
                    cx="65"
                    cy="10"
                    r="4.5"
                    fill="var(--logo-end)"
                    stroke="none"
                />
            </g>

            {/* Rounded ORBIT typography */}
            <g
                stroke={`url(#${gradientId})`}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            >
                {/* O - soft circular shape */}
                <path
                    d="
          M111 20
          C121 20 126 26 126 39
          C126 52 121 59 111 59
          C101 59 96 52 96 39
          C96 26 101 20 111 20
          Z
        "
                />

                {/* R - rounded bowl and smooth diagonal */}
                <path
                    d="
          M144 56
          V23
          H158
          C169 23 173 29 173 35
          C173 42 168 45 158 45
          H144
          M158 45
          C164 45 168 49 172 56
        "
                />

                {/* B - soft double bowls */}
                <path
                    d="
          M190 23
          V56
          H204
          C215 56 220 52 220 45
          C220 39 215 36 205 36
          H190
          M205 36
          C215 36 220 32 220 29
          C220 25 215 23 204 23
          H190
        "
                />

                {/* I - rounded terminals */}
                <path
                    d="
          M243 23
          V56
        "
                />

                {/* T - soft geometric shape */}
                <path
                    d="
          M258 23
          H291
          M274.5 23
          V56
        "
                />
            </g>
        </svg>
    );
}
