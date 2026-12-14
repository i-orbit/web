/// <reference types="node" />

import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { Sha256, sha256Bytes } from '@/utils/sha256';

function encode(value: string): Uint8Array {
    return Uint8Array.from(value, (char) => char.charCodeAt(0));
}

function toHex(bytes: Uint8Array): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function toBase64Url(bytes: Uint8Array): string {
    let binary = '';
    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('sha256Bytes', () => {
    it('matches standard SHA-256 test vectors', () => {
        expect(toHex(sha256Bytes(encode('')))).toBe(
            'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        );
        expect(toHex(sha256Bytes(encode('abc')))).toBe(
            'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
        );
    });

    it.each([55, 56, 63, 64, 65, 119, 120, 128, 4097])('hashes %i bytes across uneven chunks', (length) => {
        const input = Uint8Array.from({ length }, (_, index) => index % 256);
        const hash = new Sha256();
        for (let offset = 0; offset < input.length; offset += 19) {
            hash.update(input.subarray(offset, offset + 19));
        }
        expect(toHex(hash.digest())).toBe(createHash('sha256').update(input).digest('hex'));
    });

    it('matches the RFC 7636 S256 example', () => {
        const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
        expect(toBase64Url(sha256Bytes(encode(verifier)))).toBe(
            'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
        );
    });
});
