import { beforeEach, describe, expect, it } from 'vitest';
import { consumeAuthNotice, isAccessTokenExpired, isAuthenticated, setAuthNotice } from './oauth';

const ACCESS_TOKEN_KEY = 'access_token';
const EXPIRES_AT_KEY = 'expires_at';

describe('oauth token expiry', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    it('treats an expired access token as unauthenticated', () => {
        localStorage.setItem(ACCESS_TOKEN_KEY, 'expired-token');
        localStorage.setItem(EXPIRES_AT_KEY, String(Date.now() - 1000));

        expect(isAccessTokenExpired()).toBe(true);
        expect(isAuthenticated()).toBe(false);
    });

    it('treats a live access token as authenticated', () => {
        localStorage.setItem(ACCESS_TOKEN_KEY, 'live-token');
        localStorage.setItem(EXPIRES_AT_KEY, String(Date.now() + 60_000));

        expect(isAccessTokenExpired()).toBe(false);
        expect(isAuthenticated()).toBe(true);
    });

    it('treats tokens without expiry metadata as authenticated', () => {
        localStorage.setItem(ACCESS_TOKEN_KEY, 'legacy-token');

        expect(isAuthenticated()).toBe(true);
    });

    it('consumes the session replaced notice only once', () => {
        setAuthNotice('session_replaced');

        expect(consumeAuthNotice()).toBe('session_replaced');
        expect(consumeAuthNotice()).toBeNull();
    });
});
