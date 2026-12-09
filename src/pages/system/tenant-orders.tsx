import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Checkbox, DatePicker, Input, InputNumber, Pagination, Select } from 'antd';
import dayjs from 'dayjs';
import Modal from '@/components/modal';
import {
    Field,
    buttonLinkClassName,
    buttonPrimaryClassName,
    buttonSecondaryClassName,
} from '@/components/form-field';
import { getErrorMessage } from '@/services/request';
import { tenantApi } from '@/services/tenant';
import { tenantOrderApi } from '@/services/tenant-order';
import type { PageResult } from '@/types/common';
import type { ModuleOption } from '@/types/menu';
import type {
    Tenant,
    TenantOrder,
    TenantOrderPayload,
    TenantOrderStatus,
    TenantOrderType,
    TenantQuotaDefinition,
} from '@/types/tenant';
import { fromLocalInput, toLocalInput } from '@/utils/datetime';
import { formatDateTime } from '@/utils/format';

interface TenantOrdersModalProps {
    open: boolean;
    tenant: Tenant | null;
    quotaDefinitions: TenantQuotaDefinition[];
    moduleOptions: ModuleOption[];
    onClose: () => void;
    onChanged: () => void;
}

interface OrderFormState {
    orderNo: string;
    contractNo: string;
    contractName: string;
    contractAmount: string;
    currency: string;
    orderType: TenantOrderType;
    status: TenantOrderStatus;
    signedAtLocal: string;
    startAtLocal: string;
    endAtLocal: string;
    paidAtLocal: string;
    paymentMethod: string;
    contractUrl: string;
    remark: string;
    modules: string[];
    quotaValues: Record<string, string>;
}

const ORDER_TYPES: TenantOrderType[] = ['NEW', 'RENEW', 'UPGRADE'];

const ORDER_STATUSES: TenantOrderStatus[] = ['PENDING', 'PAID', 'CANCELLED', 'REFUNDED'];

const ORDER_TYPE_LABELS: Record<TenantOrderType, string> = {
    NEW: '新购',
    RENEW: '续费',
    UPGRADE: '升级',
};

const ORDER_STATUS_META: Record<TenantOrderStatus, { label: string; className: string }> = {
    PENDING: { label: '待支付', className: 'bg-amber-50 text-amber-600' },
    PAID: { label: '已支付', className: 'bg-emerald-50 text-emerald-600' },
    CANCELLED: { label: '已取消', className: 'bg-gray-100 text-gray-500' },
    REFUNDED: { label: '已退款', className: 'bg-rose-50 text-rose-600' },
};

const EMPTY_FORM: OrderFormState = {
    orderNo: '',
    contractNo: '',
    contractName: '',
    contractAmount: '',
    currency: 'CNY',
    orderType: 'NEW',
    status: 'PENDING',
    signedAtLocal: '',
    startAtLocal: '',
    endAtLocal: '',
    paidAtLocal: '',
    paymentMethod: '',
    contractUrl: '',
    remark: '',
    modules: [],
    quotaValues: {},
};

const EMPTY_PAGE: PageResult<TenantOrder> = {
    pageNumber: 1,
    pageSize: 10,
    total: 0,
    elements: [],
};

const PAGE_SIZE = 10;

function toDateValue(value: string) {
    return value ? dayjs(value) : null;
}

function defaultQuotaValues(
    tenant: Tenant | null,
    definitions: TenantQuotaDefinition[],
): Record<string, string> {
    return Object.fromEntries(
        definitions.map((definition) => {
            const quota = tenant?.quotas?.find((item) => item.code === definition.code);
            return [definition.code, quota?.value == null ? '' : String(quota.value)];
        }),
    );
}

function orderQuotaValues(
    order: TenantOrder,
    tenant: Tenant | null,
    definitions: TenantQuotaDefinition[],
): Record<string, string> {
    return Object.fromEntries(
        definitions.map((definition) => {
            const orderQuota = order.quotas.find((item) => item.code === definition.code);
            if (orderQuota) {
                return [definition.code, orderQuota.value == null ? '' : String(orderQuota.value)];
            }
            const tenantQuota = tenant?.quotas?.find((item) => item.code === definition.code);
            return [definition.code, tenantQuota?.value == null ? '' : String(tenantQuota.value)];
        }),
    );
}

function OrderStatusBadge({ status }: { status: TenantOrderStatus }) {
    const meta = ORDER_STATUS_META[status] ?? {
        label: status,
        className: 'bg-gray-100 text-gray-500',
    };
    return (
        <span
            className={`inline-flex rounded-[2px] px-1.5 text-[11px] leading-4 ${meta.className}`}
        >
            {meta.label}
        </span>
    );
}

export default function TenantOrdersModal({
    open,
    tenant,
    quotaDefinitions,
    moduleOptions,
    onClose,
    onChanged,
}: TenantOrdersModalProps) {
    const [view, setView] = useState<'list' | 'form'>('list');
    const [page, setPage] = useState<PageResult<TenantOrder>>(EMPTY_PAGE);
    const [pageNumber, setPageNumber] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<OrderFormState>(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const tenantId = tenant?.id;
    const nonBasicModules = useMemo(
        () => moduleOptions.filter((option) => option.systemBasic !== 1),
        [moduleOptions],
    );
    const moduleNames = useMemo(
        () => new Map(moduleOptions.map((option) => [option.code, option.name])),
        [moduleOptions],
    );

    const load = useCallback(async () => {
        if (!tenantId) {
            return;
        }
        setLoading(true);
        setError('');
        try {
            setPage(
                await tenantOrderApi.pagination({
                    tenantId,
                    pageNumber,
                    pageSize: PAGE_SIZE,
                }),
            );
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [tenantId, pageNumber]);

    useEffect(() => {
        if (open && tenantId) {
            void load();
        }
    }, [open, tenantId, load]);

    useEffect(() => {
        if (open) {
            setView('list');
            setPageNumber(1);
            setPage(EMPTY_PAGE);
            setError('');
            setFormError('');
        }
    }, [open, tenantId]);

    async function openCreate() {
        const now = dayjs();
        let inheritedModules: string[] = [];
        if (tenant) {
            try {
                inheritedModules = await tenantApi.modules(tenant.id);
            } catch {
                inheritedModules = [];
            }
        }
        setEditingId(null);
        setForm({
            ...EMPTY_FORM,
            startAtLocal: now.format('YYYY-MM-DDTHH:mm'),
            endAtLocal: now.add(1, 'year').format('YYYY-MM-DDTHH:mm'),
            modules: inheritedModules.filter((code) =>
                nonBasicModules.some((option) => option.code === code),
            ),
            quotaValues: defaultQuotaValues(tenant, quotaDefinitions),
        });
        setFormError('');
        setView('form');
    }

    function openEdit(order: TenantOrder) {
        setEditingId(order.id);
        setForm({
            orderNo: order.orderNo,
            contractNo: order.contractNo || '',
            contractName: order.contractName || '',
            contractAmount: order.contractAmount == null ? '' : String(order.contractAmount),
            currency: order.currency || 'CNY',
            orderType: order.orderType,
            status: order.status,
            signedAtLocal: toLocalInput(order.signedAt),
            startAtLocal: toLocalInput(order.startAt),
            endAtLocal: toLocalInput(order.endAt),
            paidAtLocal: toLocalInput(order.paidAt),
            paymentMethod: order.paymentMethod || '',
            contractUrl: order.contractUrl || '',
            remark: order.remark || '',
            modules: (order.modules ?? []).filter((code) =>
                nonBasicModules.some((option) => option.code === code),
            ),
            quotaValues: orderQuotaValues(order, tenant, quotaDefinitions),
        });
        setFormError('');
        setView('form');
    }

    function toggleModule(code: string) {
        setForm((current) => ({
            ...current,
            modules: current.modules.includes(code)
                ? current.modules.filter((item) => item !== code)
                : [...current.modules, code],
        }));
    }

    function setQuotaValue(code: string, value: string) {
        setForm((current) => ({
            ...current,
            quotaValues: { ...current.quotaValues, [code]: value },
        }));
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        if (!tenant || saving) {
            return;
        }
        if (!form.orderNo.trim()) {
            setFormError('订单编号不能为空');
            return;
        }
        if (form.status === 'PAID' && (!form.startAtLocal || !form.endAtLocal)) {
            setFormError('已支付订单必须填写服务开始时间和结束时间');
            return;
        }
        if (form.startAtLocal && form.endAtLocal) {
            const startAt = new Date(form.startAtLocal);
            const endAt = new Date(form.endAtLocal);
            if (
                !Number.isNaN(startAt.getTime()) &&
                !Number.isNaN(endAt.getTime()) &&
                endAt.getTime() <= startAt.getTime()
            ) {
                setFormError('服务结束时间必须晚于开始时间');
                return;
            }
        }
        setSaving(true);
        setFormError('');
        try {
            const payload: TenantOrderPayload = {
                id: editingId || undefined,
                tenantId: tenant.id,
                orderNo: form.orderNo.trim(),
                contractNo: form.contractNo.trim() || undefined,
                contractName: form.contractName.trim() || undefined,
                contractAmount:
                    form.contractAmount === '' ? null : Number(form.contractAmount),
                currency: form.currency.trim() || undefined,
                orderType: form.orderType,
                status: form.status,
                signedAt: fromLocalInput(form.signedAtLocal),
                startAt: fromLocalInput(form.startAtLocal),
                endAt: fromLocalInput(form.endAtLocal),
                paidAt: fromLocalInput(form.paidAtLocal),
                paymentMethod: form.paymentMethod.trim() || undefined,
                contractUrl: form.contractUrl.trim() || undefined,
                remark: form.remark.trim() || undefined,
                modules: form.modules,
                quotas:
                    quotaDefinitions.length > 0
                        ? quotaDefinitions.map((definition) => {
                              const value = form.quotaValues[definition.code];
                              return {
                                  quotaCode: definition.code,
                                  quotaValue:
                                      value === undefined || value === ''
                                          ? null
                                          : Number(value),
                              };
                          })
                        : undefined,
            };
            if (editingId) {
                await tenantOrderApi.update(payload);
            } else {
                await tenantOrderApi.create(payload);
            }
            setView('list');
            await load();
            onChanged();
        } catch (err) {
            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    const listFooter = (
        <>
            <button type="button" className={buttonSecondaryClassName} onClick={onClose}>
                关闭
            </button>
            <button
                type="button"
                className={buttonPrimaryClassName}
                onClick={() => void openCreate()}
            >
                新建订单
            </button>
        </>
    );

    const formFooter = (
        <>
            <button
                type="button"
                className={buttonSecondaryClassName}
                onClick={() => setView('list')}
            >
                返回列表
            </button>
            <button
                type="submit"
                form="tenant-order-form"
                className={buttonPrimaryClassName}
                disabled={saving}
            >
                {saving ? '保存中...' : '保存'}
            </button>
        </>
    );

    return (
        <Modal
            open={open}
            title={
                view === 'list'
                    ? `租户订单${tenant ? ` · ${tenant.name}` : ''}`
                    : editingId
                      ? '编辑租户订单'
                      : '新建租户订单'
            }
            description={
                view === 'list'
                    ? '订单决定租户可用的功能模块、生效时间和配额；基础功能无需订单授权。'
                    : '服务期内的已支付订单才会生效，配额留空表示不限。'
            }
            width="xl"
            onClose={onClose}
            footer={view === 'list' ? listFooter : formFooter}
        >
            {view === 'list' ? (
                <div className="space-y-3">
                    {error && (
                        <div className="rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-600">
                            {error}
                        </div>
                    )}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                <tr>
                                    <th className="px-3 py-2.5">订单编号</th>
                                    <th className="px-3 py-2.5">类型</th>
                                    <th className="px-3 py-2.5">状态</th>
                                    <th className="px-3 py-2.5">服务期</th>
                                    <th className="px-3 py-2.5">授权模块</th>
                                    <th className="px-3 py-2.5">配额</th>
                                    <th className="px-3 py-2.5 text-right">操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                {page.elements.map((order) => (
                                    <tr
                                        key={order.id}
                                        className="border-t border-gray-100 hover:bg-gray-50"
                                    >
                                        <td className="px-3 py-2.5 font-mono text-xs text-gray-700">
                                            {order.orderNo}
                                        </td>
                                        <td className="px-3 py-2.5 text-gray-600">
                                            {ORDER_TYPE_LABELS[order.orderType] ?? order.orderType}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <OrderStatusBadge status={order.status} />
                                        </td>
                                        <td className="px-3 py-2.5 text-xs text-gray-500">
                                            {formatDateTime(order.startAt)}
                                            <span className="mx-1">~</span>
                                            {formatDateTime(order.endAt)}
                                        </td>
                                        <td className="max-w-48 px-3 py-2.5 text-xs text-gray-500">
                                            {order.modules.length > 0
                                                ? order.modules
                                                      .map(
                                                          (code) => moduleNames.get(code) || code,
                                                      )
                                                      .join('、')
                                                : '—'}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs text-gray-500">
                                            {order.quotas.length > 0
                                                ? order.quotas
                                                      .map(
                                                          (quota) =>
                                                              `${quota.name} ${
                                                                  quota.value ?? '不限'
                                                              }${quota.unit ?? ''}`,
                                                      )
                                                      .join(' / ')
                                                : '—'}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                                            <button
                                                type="button"
                                                className={buttonLinkClassName}
                                                onClick={() => openEdit(order)}
                                            >
                                                编辑
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {loading && (
                        <div className="py-6 text-center text-sm text-gray-400">加载中...</div>
                    )}
                    {!loading && page.elements.length === 0 && (
                        <div className="py-10 text-center text-sm text-gray-400">
                            暂无订单，点击“新建订单”为该租户开通功能与配额。
                        </div>
                    )}
                    <div className="flex justify-end">
                        <Pagination
                            size="small"
                            current={page.pageNumber}
                            pageSize={page.pageSize}
                            total={page.total}
                            showSizeChanger={false}
                            showTotal={(total) => `共 ${total} 条`}
                            onChange={(nextPage) => setPageNumber(nextPage)}
                        />
                    </div>
                </div>
            ) : (
                <form
                    id="tenant-order-form"
                    className="space-y-4"
                    onSubmit={(event) => void handleSubmit(event)}
                >
                    <div className="grid grid-cols-3 gap-4">
                        <Field label="订单编号" required>
                            <Input
                                value={form.orderNo}
                                onChange={(event) =>
                                    setForm({ ...form, orderNo: event.target.value })
                                }
                            />
                        </Field>
                        <Field label="订单类型">
                            <Select
                                style={{ width: '100%' }}
                                value={form.orderType}
                                onChange={(value) => setForm({ ...form, orderType: value })}
                                options={ORDER_TYPES.map((value) => ({
                                    value,
                                    label: ORDER_TYPE_LABELS[value],
                                }))}
                            />
                        </Field>
                        <Field label="订单状态">
                            <Select
                                style={{ width: '100%' }}
                                value={form.status}
                                onChange={(value) => setForm({ ...form, status: value })}
                                options={ORDER_STATUSES.map((value) => ({
                                    value,
                                    label: ORDER_STATUS_META[value].label,
                                }))}
                            />
                        </Field>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <Field label="合同编号">
                            <Input
                                value={form.contractNo}
                                onChange={(event) =>
                                    setForm({ ...form, contractNo: event.target.value })
                                }
                            />
                        </Field>
                        <Field label="合同名称">
                            <Input
                                value={form.contractName}
                                onChange={(event) =>
                                    setForm({ ...form, contractName: event.target.value })
                                }
                            />
                        </Field>
                        <Field label="合同金额">
                            <InputNumber
                                style={{ width: '100%' }}
                                min={0}
                                value={
                                    form.contractAmount === ''
                                        ? null
                                        : Number(form.contractAmount)
                                }
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        contractAmount: value == null ? '' : String(value),
                                    })
                                }
                            />
                        </Field>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <Field label="币种">
                            <Input
                                value={form.currency}
                                onChange={(event) =>
                                    setForm({ ...form, currency: event.target.value })
                                }
                            />
                        </Field>
                        <Field label="支付方式">
                            <Input
                                value={form.paymentMethod}
                                onChange={(event) =>
                                    setForm({ ...form, paymentMethod: event.target.value })
                                }
                            />
                        </Field>
                        <Field label="合同附件地址">
                            <Input
                                value={form.contractUrl}
                                onChange={(event) =>
                                    setForm({ ...form, contractUrl: event.target.value })
                                }
                            />
                        </Field>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <Field label="合同签订时间">
                            <DatePicker
                                showTime
                                style={{ width: '100%' }}
                                value={toDateValue(form.signedAtLocal)}
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        signedAtLocal: value
                                            ? value.format('YYYY-MM-DDTHH:mm')
                                            : '',
                                    })
                                }
                            />
                        </Field>
                        <Field label="支付时间">
                            <DatePicker
                                showTime
                                style={{ width: '100%' }}
                                value={toDateValue(form.paidAtLocal)}
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        paidAtLocal: value
                                            ? value.format('YYYY-MM-DDTHH:mm')
                                            : '',
                                    })
                                }
                            />
                        </Field>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <Field label="服务开始时间">
                            <DatePicker
                                showTime
                                style={{ width: '100%' }}
                                value={toDateValue(form.startAtLocal)}
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        startAtLocal: value
                                            ? value.format('YYYY-MM-DDTHH:mm')
                                            : '',
                                    })
                                }
                            />
                        </Field>
                        <Field label="服务结束时间">
                            <DatePicker
                                showTime
                                style={{ width: '100%' }}
                                value={toDateValue(form.endAtLocal)}
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        endAtLocal: value
                                            ? value.format('YYYY-MM-DDTHH:mm')
                                            : '',
                                    })
                                }
                            />
                        </Field>
                    </div>

                    <div>
                        <div className="mb-2 text-xs font-medium text-[#333]">配额</div>
                        <p className="mb-2 text-xs text-[#999]">
                            由订单控制租户可用的用户数、在线数等资源上限，后续新增配额类型无需调整页面。
                            留空表示不限。
                        </p>
                        <div className="grid grid-cols-3 gap-4">
                            {quotaDefinitions.map((definition) => (
                                <Field
                                    key={definition.code}
                                    label={definition.name}
                                    hint={definition.unit ? `单位：${definition.unit}` : undefined}
                                >
                                    <InputNumber
                                        style={{ width: '100%' }}
                                        min={0}
                                        placeholder="不限"
                                        value={
                                            form.quotaValues[definition.code] === '' ||
                                            form.quotaValues[definition.code] === undefined
                                                ? null
                                                : Number(form.quotaValues[definition.code])
                                        }
                                        onChange={(value) =>
                                            setQuotaValue(
                                                definition.code,
                                                value == null ? '' : String(value),
                                            )
                                        }
                                    />
                                </Field>
                            ))}
                            {quotaDefinitions.length === 0 && (
                                <p className="text-sm text-gray-400">暂未配置租户配额类型。</p>
                            )}
                        </div>
                    </div>

                    <div>
                        <div className="mb-2 text-xs font-medium text-[#333]">功能模块</div>
                        <p className="mb-2 text-xs text-[#999]">
                            基础功能默认开通，无需订单授权；其他模块仅在已支付且处于服务期内的订单中生效。
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                            {nonBasicModules.map((option) => (
                                <label
                                    key={option.code}
                                    className="flex cursor-pointer items-center gap-3 rounded-md border border-gray-200 px-3 py-2 text-sm hover:bg-gray-50"
                                >
                                    <Checkbox
                                        checked={form.modules.includes(option.code)}
                                        onChange={() => toggleModule(option.code)}
                                    />
                                    <span className="font-medium text-gray-800">
                                        {option.name}
                                    </span>
                                    <span className="font-mono text-xs text-gray-400">
                                        {option.code}
                                    </span>
                                </label>
                            ))}
                            {nonBasicModules.length === 0 && (
                                <p className="text-sm text-gray-400">
                                    暂无可授权的业务模块，请先在功能模块管理中创建。
                                </p>
                            )}
                        </div>
                    </div>

                    <Field label="备注">
                        <Input.TextArea
                            rows={2}
                            value={form.remark}
                            onChange={(event) =>
                                setForm({ ...form, remark: event.target.value })
                            }
                        />
                    </Field>

                    {formError && <p className="text-sm text-red-500">{formError}</p>}
                </form>
            )}
        </Modal>
    );
}
