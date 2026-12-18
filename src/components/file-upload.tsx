import { useEffect, useRef, useState } from 'react';
import { UploadOutlined } from '@ant-design/icons';
import { Button, Progress } from 'antd';
import { showRequestError } from '@/services/request';
import { uploadSystemFile, type UploadAttempt, type UploadProgress } from '@/services/system-file';

interface FileUploadProps {
    id?: string;
    value?: string | null;
    onChange?: (fileId: string | null) => void;
    onBusyChange?: (busy: boolean) => void;
    disabled?: boolean;
    accept?: string;
    buttonText?: string;
    validate?: (file: File) => string | undefined;
}

const labels = {
    hashing: '正在计算校验值',
    uploading: '正在上传',
    verifying: '正在验证文件',
};

/** Uploads one file to the shared library and exposes its ID as a form value. */
export function FileUpload({
    id, value, onChange, onBusyChange, disabled, accept, buttonText = '选择文件', validate,
}: FileUploadProps) {
    const input = useRef<HTMLInputElement>(null);
    const active = useRef<AbortController | null>(null);
    const pending = useRef<{ file: File; attempt: UploadAttempt } | null>(null);
    const [progress, setProgress] = useState<UploadProgress>();
    const [uploadFailed, setUploadFailed] = useState(false);
    const [validationMessage, setError] = useState('');
    const [fileName, setFileName] = useState('');

    useEffect(() => () => active.current?.abort(), []);

    /** Runs the active selection, retaining its upload session for a retry. */
    async function upload() {
        if (!pending.current || active.current) return;
        const { file, attempt } = pending.current;
        const controller = new AbortController();
        active.current = controller;
        setError('');
        setUploadFailed(false);
        onBusyChange?.(true);
        try {
            const result = await uploadSystemFile(file, attempt, controller.signal, setProgress);
            if (controller.signal.aborted) return;
            pending.current = null;
            setFileName(file.name);
            onChange?.(result.id);
        } catch (failure) {
            if (!controller.signal.aborted) {
                setUploadFailed(true);
                showRequestError(failure);
            }
        } finally {
            active.current = null;
            if (!controller.signal.aborted) {
                setProgress(undefined);
                onBusyChange?.(false);
            }
        }
    }

    /** Validates the selected file before starting any upload. */
    function select(file: File) {
        setUploadFailed(false);
        const validationError = validate?.(file);
        pending.current = validationError ? null : { file, attempt: {} };
        if (validationError) setError(validationError);
        else void upload();
    }

    return (
        <div className="grid gap-2">
            <input id={id} ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1}
                disabled={disabled || !!progress} onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) select(file);
                }} />
            <div className="flex flex-wrap items-center gap-2">
                <Button htmlType="button" icon={<UploadOutlined />} disabled={disabled || !!progress}
                    onClick={() => input.current?.click()}>{buttonText}</Button>
                {value && <Button htmlType="button" type="text" disabled={disabled || !!progress}
                    onClick={() => {
                        pending.current = null;
                        setFileName('');
                        setError('');
                        setUploadFailed(false);
                        onChange?.(null);
                    }}>移除</Button>}
                {value && <span className="text-sm text-slate-500">{fileName || '已关联文件'}</span>}
                {uploadFailed && pending.current && <Button htmlType="button" disabled={disabled} onClick={() => void upload()}>
                    重试
                </Button>}
            </div>
            {progress && <div role="status">
                <span className="text-sm text-slate-500">{labels[progress.phase]}</span>
                <Progress percent={progress.percent} size="small" status="active" />
            </div>}
            {validationMessage && <span role="alert" className="text-sm text-red-600">{validationMessage}</span>}
        </div>
    );
}
