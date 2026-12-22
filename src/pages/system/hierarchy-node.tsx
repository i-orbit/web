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
    return <span className="orbit-tree-label">
        <span className="block truncate" title={label}>{label}</span>
        <span className="orbit-tree-actions" onClick={event => event.stopPropagation()}
            onDoubleClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
            {onCreate && <Button type="link" size="small" autoInsertSpace={false} disabled={disabled}
                title={createLabel} aria-label={createLabel} onClick={onCreate}>新建</Button>}
            {onRemove && <Button type="link" size="small" autoInsertSpace={false} danger disabled={disabled || !!removeReason}
                title={removeReason ?? '删除'} aria-label="删除" onClick={onRemove}>删除</Button>}
            {onEdit && <Button type="link" size="small" autoInsertSpace={false} disabled={disabled}
                aria-label="编辑" onClick={onEdit}>编辑</Button>}
        </span>
    </span>;
}
