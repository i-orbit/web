/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_BASE_URL: string;
    readonly VITE_IAM_BASE_URL?: string;
    readonly VITE_CORE_BASE_URL?: string;
    readonly VITE_AUTHORIZATION_URL: string;
    readonly VITE_AUTHORIZATION_PROXY_TARGET?: string;
    readonly VITE_IAM_PROXY_TARGET?: string;
    readonly VITE_CORE_PROXY_TARGET?: string;
    readonly VITE_OAUTH_CLIENT_ID: string;
    readonly VITE_OAUTH_SCOPE: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
