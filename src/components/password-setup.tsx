import { Button, Form, Input } from 'antd';
import Modal from '@/components/modal';

interface Props {
    account: string;
    current?: string;
    busy: boolean;
    onClose: () => void;
    onSave: (password: string) => void;
}

/** Collects and confirms a replacement password for the supplied account and submits it to the caller. */
export default function PasswordSetup({ account, current, busy, onClose, onSave }: Props) {
    const [form] = Form.useForm();
    const label = '新密码';
    return <Modal open width="sm" title="设置登录密码"
        description={`「${account}」正在使用临时密码，请先设置新密码再登录。`}
        onClose={() => !busy && onClose()}
        footer={<>
            <Button disabled={busy} onClick={onClose}>取消</Button>
            <Button type="primary" loading={busy} onClick={() => form.submit()}>
                保存并登录
            </Button>
        </>}>
        <Form form={form} layout="vertical" disabled={busy} onFinish={({ password }) => onSave(password)}>
            <Form.Item name="password" label={label} rules={[
                { required: true, whitespace: true, message: `请输入${label}` },
                { min: 8, message: '密码至少 8 位' },
                { validator: async (_, value) => {
                    if (value && value === current) throw new Error('新密码不能与临时密码相同');
                    if (new TextEncoder().encode(value).length > 72) throw new Error('密码最多 72 字节');
                } },
            ]}>
                <Input.Password autoComplete="new-password" placeholder="至少 8 位，最多 72 字节" />
            </Form.Item>
            <Form.Item name="confirmation" label={`确认${label}`} dependencies={['password']} rules={[
                { required: true, message: '请再次输入密码' },
                { validator: async (_, value) => {
                    if (value && value !== form.getFieldValue('password')) throw new Error('两次输入的密码不一致');
                } },
            ]}>
                <Input.Password autoComplete="new-password" placeholder="请再次输入密码" />
            </Form.Item>
        </Form>
    </Modal>;
}
