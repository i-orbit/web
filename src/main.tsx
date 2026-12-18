import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider, type ThemeConfig } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { router } from '@/router';
import '@/assets/styles/index.css';

const antdTheme: ThemeConfig = {
    token: {
        colorPrimary: '#339af0',
        colorLink: '#228be6',
        colorText: '#495060',
        colorBorder: '#eaeaea',
        borderRadius: 3,
        fontSize: 13,
        controlHeight: 28,
        colorBgLayout: '#ffffff',
        fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    },
    components: {
        Layout: {
            headerBg: '#ffffff',
            siderBg: '#0f172a',
            headerHeight: 44,
            headerPadding: '0 12px',
        },
        Menu: {
            darkItemBg: 'transparent',
            darkSubMenuItemBg: 'transparent',
            darkItemSelectedBg: '#339af0',
            darkItemHoverBg: 'rgba(255, 255, 255, 0.06)',
            itemBorderRadius: 2,
            itemHeight: 38,
            itemMarginInline: 8,
        },
        Button: {
            primaryShadow: 'none',
            defaultShadow: 'none',
            dangerShadow: 'none',
            fontWeight: 400,
        },
        Modal: {
            headerBg: '#f8f9fb',
            titleFontSize: 14,
            contentBg: '#ffffff',
        },
    },
};

ConfigProvider.config({
    holderRender: (children) => <ConfigProvider locale={zhCN} theme={antdTheme}>{children}</ConfigProvider>,
});

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <ConfigProvider locale={zhCN} theme={antdTheme}>
            <RouterProvider router={router} />
        </ConfigProvider>
    </StrictMode>,
);
