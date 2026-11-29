import { CheckSquare, Square } from 'lucide-react';
import type { ChecklistItemData } from '../../types/application';

interface ChecklistItemProps {
  item: ChecklistItemData;
  onToggle: () => void;
}

export function ChecklistItem({ item, onToggle }: ChecklistItemProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="checkbox"
      aria-checked={item.completed}
      className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl border border-op-border bg-op-elevated/60 px-3 py-2.5 text-left text-sm transition-colors hover:border-op-primary/40"
    >
      <span className="mt-0.5 shrink-0">
        {item.completed ? (
          <CheckSquare className="h-4 w-4 text-op-success" aria-hidden="true" />
        ) : (
          <Square className="h-4 w-4 text-op-muted" aria-hidden="true" />
        )}
      </span>
      <span
        className={`text-xs leading-relaxed ${
          item.completed ? 'text-op-muted line-through' : 'text-op-text'
        }`}
      >
        {item.label}
      </span>
    </button>
  );
}
