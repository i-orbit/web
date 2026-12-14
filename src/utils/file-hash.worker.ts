import { Sha256 } from './sha256';

/** Reports progress while hashing the file in bounded chunks off the main thread. */
self.onmessage = async ({ data: file }: MessageEvent<File>) => {
    try {
        const hash = new Sha256();
        const chunkSize = 4 * 1024 * 1024;
        for (let offset = 0; offset < file.size; offset += chunkSize) {
            const end = Math.min(file.size, offset + chunkSize);
            hash.update(new Uint8Array(await file.slice(offset, end).arrayBuffer()));
            self.postMessage({ progress: end / file.size });
        }
        const sha256 = Array.from(hash.digest(), (byte) => byte.toString(16).padStart(2, '0')).join('');
        self.postMessage({ sha256 });
    } catch {
        self.postMessage({ error: true });
    }
};
