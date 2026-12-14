/**
 * SHA-256 纯 JS 实现。
 *
 * 内网 HTTP 部署时浏览器不会暴露 window.crypto.subtle（仅安全上下文可用），
 * 但 OAuth2 PKCE 的 S256 仍然需要 SHA-256；Web Crypto 不可用时自动降级到这里。
 */
const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotateRight(value: number, bits: number): number {
    return (value >>> bits) | (value << (32 - bits));
}

/** Updates the digest state using a complete 64-byte block. */
function compress(hash: Uint32Array, words: Uint32Array, view: DataView, offset: number): void {
    for (let i = 0; i < 16; i += 1) {
        words[i] = view.getUint32(offset + i * 4);
    }
    for (let i = 16; i < 64; i += 1) {
        const s0 =
            rotateRight(words[i - 15], 7) ^
            rotateRight(words[i - 15], 18) ^
            (words[i - 15] >>> 3);
        const s1 =
            rotateRight(words[i - 2], 17) ^
            rotateRight(words[i - 2], 19) ^
            (words[i - 2] >>> 10);
        words[i] = (words[i - 16] + s0 + words[i - 7] + s1) >>> 0;
    }

    let a = hash[0];
    let b = hash[1];
    let c = hash[2];
    let d = hash[3];
    let e = hash[4];
    let f = hash[5];
    let g = hash[6];
    let h = hash[7];

    for (let i = 0; i < 64; i += 1) {
        const s1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + s1 + ch + K[i] + words[i]) >>> 0;
        const s0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (s0 + maj) >>> 0;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
    }

    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
}

/** Incremental SHA-256 for streaming files and insecure-context PKCE. */
export class Sha256 {
    private readonly hash = new Uint32Array([
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ]);
    private readonly words = new Uint32Array(64);
    private readonly tail = new Uint8Array(64);
    private length = 0;

    /** Appends bytes to the digest without retaining the supplied chunk. */
    update(input: Uint8Array): void {
        const previousTail = this.length % 64;
        this.length += input.length;
        let offset = 0;
        if (previousTail) {
            offset = Math.min(input.length, 64 - previousTail);
            this.tail.set(input.subarray(0, offset), previousTail);
            if (previousTail + offset < 64) return;
            compress(this.hash, this.words, new DataView(this.tail.buffer), 0);
        }
        const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
        for (; offset + 64 <= input.length; offset += 64) {
            compress(this.hash, this.words, view, offset);
        }
        this.tail.set(input.subarray(offset), 0);
    }

    /** Finalizes the digest and returns its 32 bytes. */
    digest(): Uint8Array {
        const tailLength = this.length % 64;
        const padding = new Uint8Array(tailLength < 56 ? 64 : 128);
        padding.set(this.tail.subarray(0, tailLength));
        padding[tailLength] = 0x80;
        const view = new DataView(padding.buffer);
        const bits = this.length * 8;
        view.setUint32(padding.length - 8, Math.floor(bits / 0x100000000));
        view.setUint32(padding.length - 4, bits >>> 0);
        for (let offset = 0; offset < padding.length; offset += 64) {
            compress(this.hash, this.words, view, offset);
        }
        const result = new Uint8Array(32);
        const output = new DataView(result.buffer);
        this.hash.forEach((value, index) => output.setUint32(index * 4, value));
        return result;
    }
}

/** Returns the SHA-256 digest of a complete byte array. */
export function sha256Bytes(input: Uint8Array): Uint8Array {
    const hash = new Sha256();
    hash.update(input);
    return hash.digest();
}
