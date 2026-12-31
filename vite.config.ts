/// <reference types="vitest" />
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // 业务服务统一走网关前缀，默认复用授权服务器所在的网关地址
  const gatewayTarget = env.VITE_AUTHORIZATION_PROXY_TARGET || 'http://localhost:8080';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      open: true,
      proxy: {
        // 开发环境把授权服务器代理到当前 origin，保证登录 Cookie 是同源 Cookie
        '/authorization': {
          target: env.VITE_AUTHORIZATION_PROXY_TARGET || 'http://localhost:30703',
          changeOrigin: true,
        },
        // 业务服务按网关前缀代理：/iam/** 和 /core/** 由统一网关转发到对应服务
        '/iam': {
          target: env.VITE_IAM_PROXY_TARGET || gatewayTarget,
          changeOrigin: true,
        },
        '/message': {
          target: env.VITE_MESSAGE_PROXY_TARGET || gatewayTarget,
          changeOrigin: true,
        },
        '/orchestrator': {
          target: env.VITE_ORCHESTRATOR_PROXY_TARGET || gatewayTarget,
          changeOrigin: true,
        },
        '/core': {
          target: env.VITE_CORE_PROXY_TARGET || gatewayTarget,
          changeOrigin: true,
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './tests/setup.ts',
      css: true,
    },
  };
});
