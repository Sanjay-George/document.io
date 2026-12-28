import TextButton from '@/companion/TextButton';
import { useEscape } from '@/companion/useEscape';

type Props = {
    onConfirm: () => void;
    onCancel: () => void;
    /** Reply-sized text. */
    compact?: boolean;
};

/** "Delete? Yes No", shown in place of a Delete button. Escape means No. */
export default function ConfirmDelete({ onConfirm, onCancel, compact = false }: Props) {
    useEscape(onCancel);
    const textSize = compact ? '!text-[11px]' : '!text-[12.5px]';
    return (
        <span className="flex flex-none items-center gap-2.5">
            <span className={`font-semibold text-dio-primary ${textSize}`}>Delete?</span>
            {/* Yes never sits where Delete was, so a double-click can't delete. */}
            <TextButton label="Yes" onClick={onConfirm} className={`${textSize} text-dio-danger-muted hover:text-dio-danger`} />
            <TextButton label="No" onClick={onCancel} className={`${textSize} text-dio-tertiary hover:text-dio-primary`} />
        </span>
    );
}
