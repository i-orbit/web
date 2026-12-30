import { useEffect, useState } from 'react';
import { Button, Checkbox, Empty, Pagination, Segmented, Select, Spin } from 'antd';
import { MailOutlined, MailFilled, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useBusinessTypes } from '@/hooks/use-business-types';
import Modal from '@/components/modal';
import { inboxApi, INBOX_CHANGED, type InboxMessage, type ReadStatus } from '@/services/inbox';
import { showRequestError } from '@/services/request';
import { dateBounds, periods, type Period } from '@/utils/date-period';
import { formatDateTime } from '@/utils/format';

/** Renders the signed-in user's system messages, reading controls and date filters. */
export default function Inbox() {
    const types = useBusinessTypes();
    const [businessType, setBusinessType] = useState<string>();
    const [period, setPeriod] = useState<Period>('today');
    const [status, setStatus] = useState<ReadStatus | 'ALL'>('ALL');
    const [page, setPage] = useState(1);
    const [size, setSize] = useState(10);
    const [total, setTotal] = useState(0);
    const [rows, setRows] = useState<InboxMessage[]>([]);
    const [selected, setSelected] = useState<string[]>([]);
    const [detail, setDetail] = useState<InboxMessage>();
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        let active = true;
        setSelected([]);
        setFailed(false);
        setLoading(true);
        void inboxApi.list({
            pageNumber: page, pageSize: size, businessType, readingStatuses: status === 'ALL' ? undefined : status,
            ...dateBounds(period),
        }).then((result) => {
            if (!active) return;
            const last = Math.max(1, Math.ceil(result.total / size));
            if (page > last) {
                setPage(last);
                return;
            }
            setRows(result.elements ?? []);
            setTotal(result.total);
        }).catch(() => {
            if (active) setFailed(true);
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, [page, size, period, status, businessType, revision]);

    /** Refreshes the filtered page and the independent unread badge. */
    function refresh() {
        setRevision((value) => value + 1);
        window.dispatchEvent(new Event(INBOX_CHANGED));
    }

    /** Updates the supplied IDs and synchronizes the open detail after a successful write. */
    async function mark(ids: string[], target: ReadStatus) {
        if (busy || !ids.length) return;
        setBusy(true);
        try {
            await inboxApi.mark(ids, target);
            setDetail((item) => item && ids.includes(item.id) ? { ...item, readStatus: target } : item);
            refresh();
        } catch (error) {
            showRequestError(error);
        } finally {
            setBusy(false);
        }
    }

    /** Opens the chosen message and acknowledges it only when previously unread. */
    function open(item: InboxMessage) {
        setDetail(item);
        if (item.readStatus === 'UNREAD') void mark([item.id], 'READ');
    }

    const blocked = busy || loading;
    const allSelected = rows.length > 0 && selected.length === rows.length;
    return <section className="orbit-page" aria-label="消息中心">
        <div className="orbit-panel">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <h1 className="text-base font-semibold text-slate-800">系统消息</h1>
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <Segmented aria-label="消息状态" value={status} options={[
                        { label: '全部', value: 'ALL' }, { label: '未读', value: 'UNREAD' }, { label: '已读', value: 'READ' },
                    ]} onChange={(value) => { setStatus(value as typeof status); setPage(1); }} />
                    {types.options.length > 0 && <Select<string> aria-label="业务类型" allowClear
                        className="w-36" placeholder="全部业务类型" value={businessType} options={types.options}
                        onChange={value => { setBusinessType(value); setPage(1); }} />}
                    <Segmented<Period> aria-label="消息日期" value={period} options={periods}
                        className="max-sm:w-full max-sm:[&_.ant-segmented-group]:grid! max-sm:[&_.ant-segmented-group]:grid-cols-4"
                        onChange={(value) => { setPeriod(value); setPage(1); }} />
                    <Button aria-label="刷新消息" icon={<ReloadOutlined />} onClick={refresh} disabled={blocked} />
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-3">
                <Checkbox checked={allSelected} indeterminate={!!selected.length && !allSelected}
                    disabled={blocked || failed || !rows.length}
                    onChange={(e) => setSelected(e.target.checked ? rows.map((row) => row.id) : [])}>
                    {selected.length ? `已选 ${selected.length} 条` : '本页全选'}
                </Checkbox>
                <Button size="small" disabled={blocked || !selected.length} onClick={() => void mark(selected, 'READ')}>标为已读</Button>
                <Button size="small" disabled={blocked || !selected.length} onClick={() => void mark(selected, 'UNREAD')}>标为未读</Button>
            </div>
            {loading ? <div className="p-12 text-center"><Spin /></div> : failed
                ? <Empty description="消息加载失败" className="py-10"><Button onClick={refresh}>重新加载</Button></Empty>
                : !rows.length ? <Empty description="暂无符合条件的系统消息" className="py-10" />
                : <ul className="divide-y divide-slate-100">
                    {rows.map((item) => {
                        const unread = item.readStatus === 'UNREAD';
                        const created = item.createdAt ? dayjs(item.createdAt) : null;
                        return <li key={item.id} className="flex items-center gap-3 px-4 transition-colors hover:bg-slate-50 sm:gap-4 sm:px-5">
                            <Checkbox aria-label={`选择${item.title}`} checked={selected.includes(item.id)} disabled={busy}
                                onChange={(e) => setSelected(e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))} />
                            <button type="button" disabled={busy} onClick={() => open(item)}
                                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-4 text-left">
                                <span className={`hidden size-9 shrink-0 items-center justify-center rounded-full sm:flex ${unread ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                                    {unread ? <MailFilled /> : <MailOutlined />}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-2">
                                        <span className={`truncate ${unread ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>{item.title || '系统消息'}</span>
                                        {item.businessType && <span className="shrink-0 text-xs text-slate-500">{types.label(item.businessType)}</span>}
                                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs ${unread ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>{unread ? '未读' : '已读'}</span>
                                    </span>
                                    <span className="mt-1 block truncate text-sm text-slate-500">{item.content}</span>
                                </span>
                                <time className="w-20 shrink-0 text-center text-xs leading-5 text-slate-500 tabular-nums">
                                    {created?.isValid() ? <>
                                        <span className="block font-medium text-slate-700">{created.format('HH:mm:ss')}</span>
                                        {created.format('YYYY-MM-DD')}
                                    </> : '—'}
                                </time>
                            </button>
                        </li>;
                    })}
                </ul>}
            {!failed && total > 0 && <div className="border-t border-slate-100">
                <div className="mx-4 my-4 sm:mx-5">
                    <Pagination align="end" responsive
                        current={page} pageSize={size} total={total} showTotal={(count) => `共 ${count} 条`}
                        showSizeChanger pageSizeOptions={[10, 20, 50, 100]}
                        onChange={(next, limit) => { setPage(limit === size ? next : 1); setSize(limit); }} />
                </div>
            </div>}
        </div>
        {detail && <Modal open title={detail.title || '系统消息'} description={[detail.businessType && types.label(detail.businessType), formatDateTime(detail.createdAt)].filter(Boolean).join(" · ")}
            onClose={() => setDetail(undefined)} footer={<>
                <Button loading={busy} onClick={() => void mark([detail.id], detail.readStatus === 'READ' ? 'UNREAD' : 'READ')}>
                    {detail.readStatus === 'READ' ? '标为未读' : '标为已读'}
                </Button>
                <Button type="primary" onClick={() => setDetail(undefined)}>关闭</Button>
            </>}>
            <div className="break-words whitespace-pre-wrap leading-7 text-slate-700">{detail.content}</div>
        </Modal>}
    </section>;
}
