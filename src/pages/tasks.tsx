import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, DatePicker, Empty, Input, Pagination, Segmented, Spin, Tag, message } from 'antd';
import { ArrowRightOutlined, ClockCircleOutlined, ReloadOutlined, UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import Modal from '@/components/modal';
import { tasksApi, TASKS_CHANGED, type Priority, type Task, type TaskStatus } from '@/services/tasks';
import { showRequestError } from '@/services/request';
import { dateBounds, periods, type Period, type Range } from '@/utils/date-period';

const groupLabels = { ALL: '组内全员处理', ANY: '组内一人处理' };

const statuses: { value: TaskStatus; label: string }[] = [
    { value: 'PENDING', label: '我的待办' }, { value: 'IN_PROGRESS', label: '处理中' },
    { value: 'COMPLETED', label: '已完成' }, { value: 'CANCELLED', label: '已取消' },
];
const priorities = {
    URGENT: { label: '紧急', color: 'red' }, HIGH: { label: '高', color: 'orange' },
    NORMAL: { label: '普通', color: 'blue' }, LOW: { label: '低', color: 'default' },
};
const priorityOptions: { value: Priority | ''; label: string }[] = [{ value: '', label: '全部优先级' },
    ...Object.entries(priorities).map(([value, item]) => ({ value: value as Priority, label: item.label }))];

/** Renders the signed-in user's task cards, filters and assignment actions. */
export default function Tasks() {
    const navigate = useNavigate();
    const [status, setStatus] = useState<TaskStatus>('PENDING');
    const [priority, setPriority] = useState<Priority | ''>('');
    const [period, setPeriod] = useState<Period>('all');
    const [range, setRange] = useState<Range | null>(null);
    const [keyword, setKeyword] = useState('');
    const [page, setPage] = useState(1);
    const [size, setSize] = useState(12);
    const [total, setTotal] = useState(0);
    const [rows, setRows] = useState<Task[]>([]);
    const [detail, setDetail] = useState<Task>();
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [revision, setRevision] = useState(0);
    const [now, setNow] = useState(Date.now);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 60000);
        /** Revalidates grants and progress after work in another tab. */
        function onFocus() {
            setRevision(value => value + 1);
        }
        window.addEventListener('focus', onFocus);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', onFocus);
        };
    }, []);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setFailed(false);
        void tasksApi.list({
            pageNumber: page, pageSize: size, status, keyword: keyword || undefined,
            priority: priority || undefined, ...dateBounds(period, range),
        }).then((result) => {
            if (!active) return;
            const last = Math.max(1, Math.ceil(result.total / size));
            if (page > last) {
                setPage(last);
                return;
            }
            setDetail(current => current && result.elements?.find(item => item.id === current.id));
            setRows(result.elements ?? []);
            setTotal(result.total);
        }).catch(() => {
            if (active) {
                setDetail(undefined);
                setFailed(true);
            }
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, [status, priority, period, range, keyword, size, page, revision]);

    /** Reloads the current page and the independent pending count. */
    function refresh() {
        setRevision(value => value + 1);
        window.dispatchEvent(new Event(TASKS_CHANGED));
    }

    /** Updates one assignment and opens its internal destination only after a successful start. */
    async function change(task: Task, action: 'start' | 'complete' | 'release', destination?: string) {
        setBusy(true);
        try {
            const result = await tasksApi.change(task.id, action);
            setDetail(undefined);
            refresh();
            if (!result.affected) {
                void message.warning('任务状态已变化，请刷新后重试');
            } else if (action === 'start' && destination) {
                navigate(destination);
            }
        } catch (error) {
            showRequestError(error);
        } finally {
            setBusy(false);
        }
    }

    /** Rechecks a shared claim before reopening the supplied internal destination from a stale card. */
    async function resume(task: Task, path: string) {
        setBusy(true);
        try {
            if (!task.claimedByMe || await tasksApi.ownsClaim(task.id)) {
                navigate(path);
            } else {
                setDetail(undefined);
                refresh();
                void message.warning('任务领取状态已变化');
            }
        } catch (error) {
            showRequestError(error);
        } finally {
            setBusy(false);
        }
    }

    /** Returns eligible controls for the supplied assignment, including manual completion only when permitted. */
    function actions(task: Task) {
        const pending = task.status === 'PENDING';
        if (!pending && task.status !== 'IN_PROGRESS') return null;
        if (task.claimedByOther) return <Tag color="processing">其他成员处理中</Tag>;
        const shared = task.groupMode === 'ANY';
        const path = task.url && /^\/(?!\/)/.test(task.url) && !/[\\\r\n\t]/.test(task.url) ? task.url : undefined;
        return <div className="flex flex-wrap justify-end gap-2">
            {task.claimedByMe && <Button disabled={busy} onClick={() => change(task, 'release')}>释放任务</Button>}
            {task.completionMode === 'MANUAL' && !(pending && shared) && <Button disabled={busy} type={path || pending ? 'default' : 'primary'}
                onClick={() => change(task, 'complete')}>标记完成</Button>}
            {(path || (pending && !task.url)) && <Button type="primary" disabled={busy}
                onClick={() => {
                    if (pending) void change(task, 'start', path);
                    else if (path) void resume(task, path);
                }}>
                {pending && shared ? '领取并处理' : path ? '去处理' : '开始处理'}<ArrowRightOutlined />
            </Button>}
        </div>;
    }

    return <section className="orbit-page" aria-label="任务中心">
        <div className="orbit-panel">
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4">
                <h1 className="mr-auto text-base font-semibold text-slate-800">任务中心</h1>
                <Input.Search allowClear placeholder="搜索标题或描述" maxLength={128} style={{ maxWidth: 260 }}
                    onSearch={value => { setKeyword(value.trim()); setPage(1); }} />
                <Button aria-label="刷新任务" icon={<ReloadOutlined />} onClick={refresh} disabled={loading || busy} />
            </div>
            <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
                <Segmented<TaskStatus> aria-label="任务状态" value={status} options={statuses}
                    onChange={value => { setStatus(value); setPage(1); }} />
                <Segmented<Priority | ''> aria-label="任务优先级" value={priority} options={priorityOptions}
                    onChange={value => { setPriority(value); setPage(1); }} />
                <Segmented<Period> aria-label="创建日期" value={period} options={periods}
                    className="max-sm:w-full max-sm:[&_.ant-segmented-group]:grid! max-sm:[&_.ant-segmented-group]:grid-cols-3"
                    onChange={value => { setPeriod(value); setPage(1); }} />
                {period === 'custom' && <DatePicker.RangePicker value={range} placeholder={['开始日期', '结束日期']}
                    onChange={dates => { setRange(dates?.[0] && dates[1] ? [dates[0], dates[1]] : null); setPage(1); }} />}
            </div>
        </div>
        {loading ? <div className="p-12 text-center"><Spin /></div> : failed
            ? <Empty className="py-12" description="任务加载失败"><Button onClick={refresh}>重新加载</Button></Empty>
            : !rows.length ? <Empty className="py-12" description="暂无符合条件的任务" />
            : <ul className="my-2 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {rows.map(task => {
                    const priority = priorities[task.priority];
                    const overdue = task.dueAt && dayjs(task.dueAt).valueOf() < now
                        && (task.status === 'PENDING' || task.status === 'IN_PROGRESS');
                    return <li key={task.id} className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white transition-shadow hover:shadow-md">
                        <button type="button" className="flex flex-1 cursor-pointer flex-col gap-3 p-5 text-left"
                            onClick={() => setDetail(task)}>
                            <span className="flex w-full items-center justify-between gap-2">
                                <Tag color={priority.color}>{priority.label}</Tag>
                                {task.groupMode && <span className="shrink-0 text-xs text-slate-600">{groupLabels[task.groupMode]}</span>}
                                <span className="ml-auto truncate text-xs text-slate-500">{task.businessType}</span>
                            </span>
                            <span className="line-clamp-2 break-all text-base font-semibold text-slate-900">{task.title}</span>
                            <span className="mb-2 line-clamp-2 min-h-10 break-all text-sm leading-5 text-slate-500">{task.description || '暂无描述'}</span>
                            <span className="mt-auto max-w-full truncate text-xs text-slate-500"><UserOutlined /> 发起人 · {task.initiatorId || '系统'}</span>
                            <span className={overdue ? 'text-xs text-red-600' : 'text-xs text-slate-500'}>
                                <ClockCircleOutlined /> {overdue ? '已逾期' : '截止时间'} · {task.dueAt ? dayjs(task.dueAt).format('YYYY-MM-DD HH:mm') : '不限'}
                            </span>
                        </button>
                        <div className="mx-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 py-3">
                            <Button type="link" style={{ paddingInline: 0 }} onClick={() => setDetail(task)}>查看详情</Button>
                            {actions(task)}
                        </div>
                    </li>;
                })}
            </ul>}
        {!failed && total > 0 && <div className="orbit-panel">
            <div className="mx-5 my-4"><Pagination align="end" responsive current={page} pageSize={size} total={total}
                showSizeChanger pageSizeOptions={[12, 24, 48, 96]} showTotal={count => `共 ${count} 项`}
                onChange={(next, limit) => { setPage(limit === size ? next : 1); setSize(limit); }} /></div>
        </div>}
        {detail && <Modal open title={detail.title} description={detail.businessType} onClose={() => setDetail(undefined)}
            footer={actions(detail)}>
            <p className="mb-5 whitespace-pre-wrap break-all leading-7">{detail.description || '暂无描述'}</p>
            <div className="grid gap-2 break-all text-sm text-slate-500">
                {detail.groupMode && <span>处理方式 · {groupLabels[detail.groupMode]}</span>}
                <span>来源 · {detail.source} / {detail.businessId}</span>
                <span>发起人 · {detail.initiatorId || '系统'}</span>
                <span>创建时间 · {dayjs(detail.createdAt).format('YYYY-MM-DD HH:mm:ss')}</span>
                <span>截止时间 · {detail.dueAt ? dayjs(detail.dueAt).format('YYYY-MM-DD HH:mm:ss') : '不限'}</span>
            </div>
        </Modal>}
    </section>;
}
