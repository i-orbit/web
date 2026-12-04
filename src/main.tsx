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
      siderBg: '#252c48',
      headerHeight: 44,
      headerPadding: '0 12px',
    },
    Menu: {
      darkItemBg: '#252c48',
      darkSubMenuItemBg: '#1d2039',
      darkItemSelectedBg: '#1d2039',
      darkItemHoverBg: '#333860',
      darkItemColor: 'rgba(255, 255, 255, 0.82)',
      darkItemSelectedColor: '#ffffff',
      itemBorderRadius: 0,
      itemHeight: 42,
      itemMarginInline: 0,
      itemMarginBlock: 0,
      iconSize: 15,
      collapsedIconSize: 15,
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={zhCN} theme={antdTheme}>
      <RouterProvider router={router} />
    </ConfigProvider>
  </StrictMode>,
);
