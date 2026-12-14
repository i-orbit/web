import axios from 'axios';
import { coreClient } from './request';

export interface SystemFile {
    id: string;
    sha256: string;
    originalName: string;
    sizeBytes: number;
    extension: string | null;
    verificationStatus: 'VERIFIED';
}

interface UploadStatus {
    uploadId: string | null;
    partSizeBytes: number;
    partCount: number;
    uploadedParts: number[];
    phase: 'UPLOADING' | 'VERIFYING' | 'FAILED' | 'COMPLETED';
    verifiedBytes: number;
    failure: string | null;
    file: SystemFile | null;
}

export interface UploadAttempt {
    sha256?: string;
    uploadId?: string;
}

export interface UploadProgress {
    phase: 'hashing' | 'uploading' | 'verifying';
    percent: number;
}

const files = '/api/files';
const uploads = files + '/uploads';

/** Fetches private file content through the authenticated core client. */
export function fetchSystemFile(id: string, signal: AbortSignal): Promise<Blob> {
    return coreClient.get<Blob>(`${files}/${encodeURIComponent(id)}/content`, undefined,
        { signal, responseType: 'blob' });
}

/** Identifies canonical file IDs without interpreting legacy URL values. */
export function isSystemFileId(value: string): boolean {
    return /^[0-9a-f]{32}$/.test(value);
}

/** Computes a file digest in a worker and terminates it on completion or cancellation. */
function hashFile(file: File, signal: AbortSignal, progress: (fraction: number) => void): Promise<string> {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL('../utils/file-hash.worker.ts', import.meta.url), { type: 'module' });
        const cleanup = () => {
            worker.terminate();
            signal.removeEventListener('abort', abort);
        };
        const abort = () => {
            cleanup();
            reject(signal.reason);
        };
        const fail = () => {
            cleanup();
            reject(new Error('无法计算文件校验值'));
        };
        signal.addEventListener('abort', abort, { once: true });
        worker.onerror = fail;
        worker.onmessage = ({ data }: MessageEvent<{ sha256?: string; progress?: number; error?: boolean }>) => {
            if (data.error) fail();
            else if (data.sha256) {
                cleanup();
                resolve(data.sha256);
            } else if (data.progress !== undefined) progress(data.progress);
        };
        worker.postMessage(file);
    });
}

/** Waits between status checks and stops promptly when the upload is cancelled. */
function pollDelay(signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
        const abort = () => {
            clearTimeout(timer);
            reject(signal.reason);
        };
        const timer = setTimeout(() => {
            signal.removeEventListener('abort', abort);
            resolve();
        }, 1000);
        signal.addEventListener('abort', abort, { once: true });
    });
}

/** Uploads a file with hash matching, resumable parts and background verification. */
export async function uploadSystemFile(
    file: File,
    attempt: UploadAttempt,
    signal: AbortSignal,
    progress: (value: UploadProgress) => void,
): Promise<SystemFile> {
    const report = (phase: UploadProgress['phase'], fraction: number) =>
        progress({ phase, percent: Math.min(100, Math.floor(fraction * 100)) });
    report('hashing', 0);
    attempt.sha256 ??= await hashFile(file, signal, (fraction) => report('hashing', fraction));
    const multipartOptions = { signal, timeout: 0, headers: { 'Content-Type': 'multipart/form-data' } };
    if (file.size === 0) {
        const body = new FormData();
        body.append('file', file);
        body.append('sha256', attempt.sha256);
        report('uploading', 0);
        return coreClient.post<SystemFile>(files, body, multipartOptions);
    }

    let status: UploadStatus | undefined;
    if (attempt.uploadId) {
        try {
            status = await coreClient.get<UploadStatus>(`${uploads}/${attempt.uploadId}`, undefined, { signal });
        } catch (error) {
            if (!axios.isAxiosError(error) || error.response?.status !== 404) throw error;
            attempt.uploadId = undefined;
        }
    }
    status ??= await coreClient.post<UploadStatus>(uploads,
        { originalName: file.name, sizeBytes: file.size, sha256: attempt.sha256 }, { signal });
    if (status.file) return status.file;
    if (!status.uploadId) throw new Error('服务未返回有效的上传会话');
    attempt.uploadId = status.uploadId;
    const session = `${uploads}/${status.uploadId}`;

    if (status.phase !== 'VERIFYING') {
        const received = new Set(status.uploadedParts);
        const partSize = status.partSizeBytes;
        let uploaded = status.uploadedParts.reduce((bytes, part) =>
            bytes + Math.min(partSize, file.size - (part - 1) * partSize), 0);
        report('uploading', uploaded / file.size);
        for (let number = 1; number <= status.partCount; number += 1) {
            if (received.has(number)) continue;
            const start = (number - 1) * partSize;
            const end = Math.min(start + partSize, file.size);
            const body = new FormData();
            body.append('file', file.slice(start, end), file.name);
            await coreClient.put<void>(`${session}/parts/${number}`, body, multipartOptions);
            uploaded += end - start;
            report('uploading', uploaded / file.size);
        }
        status = await coreClient.post<UploadStatus>(`${session}/complete`, undefined, { signal });
    }

    let reclaimAfter = Date.now() + 30_000;
    while (!status.file) {
        if (status.phase === 'FAILED') throw new Error(status.failure || '文件校验失败');
        report('verifying', status.verifiedBytes / file.size);
        await pollDelay(signal);
        status = await coreClient.get<UploadStatus>(session, undefined, { signal });
        // Completion requests are idempotent and can reclaim a stalled verification worker.
        if (status.phase === 'VERIFYING' && Date.now() >= reclaimAfter) {
            status = await coreClient.post<UploadStatus>(`${session}/complete`, undefined, { signal });
            reclaimAfter = Date.now() + 30_000;
        }
    }
    return status.file;
}
