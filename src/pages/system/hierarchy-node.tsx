import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { Button } from 'antd';

interface NodeProps {
    label: string;
    disabled?: boolean;
    createLabel?: string;
    onCreate?: () => void;
    onEdit?: () => void;
    onRemove?: () => void;
    removeReason?: string;
}

/** Returns a tree label with optional actions that operate independently of tree selection. */
export function HierarchyNode({ label, disabled, createLabel = '新建下级', onCreate, onEdit, onRemove, removeReason }: NodeProps) {
    return <span className="flex items-center gap-1">
        <span className="min-w-0 flex-1 break-all">{label}</span>
        <span className="flex shrink-0" onClick={event => event.stopPropagation()}
            onDoubleClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
            {onCreate && <Button type="text" size="small" icon={<PlusOutlined />} disabled={disabled}
                title={createLabel} aria-label={createLabel} onClick={onCreate} />}
            {onEdit && <Button type="text" size="small" icon={<EditOutlined />} disabled={disabled}
                title="编辑" aria-label="编辑" onClick={onEdit} />}
            {onRemove && <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={disabled || !!removeReason}
                title={removeReason ?? '删除'} aria-label="删除" onClick={onRemove} />}
        </span>
    </span>;
}
