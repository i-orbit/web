import '@testing-library/jest-dom/vitest';

// antd 的响应式栅格依赖 matchMedia，jsdom 未实现
if (typeof window !== 'undefined' && !window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string) =>
            ({
                matches: false,
                media: query,
                onchange: null,
                addListener: () => undefined,
                removeListener: () => undefined,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
                dispatchEvent: () => false,
            }) as MediaQueryList,
    });
}

if (typeof window !== 'undefined' && !('ResizeObserver' in window)) {
    class ResizeObserverMock {
        observe() {}

        unobserve() {}

        disconnect() {}
    }
    Object.defineProperty(window, 'ResizeObserver', {
        writable: true,
        value: ResizeObserverMock,
    });
}
