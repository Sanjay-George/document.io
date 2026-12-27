import { ReactNode } from 'react';

type Props = {
    /** Tooltip and accessible name. */
    label: string;
    onClick: () => void;
    /** A toggle's state; omit for a plain button. */
    pressed?: boolean;
    /** Fainter until hovered, for secondary actions. */
    quiet?: boolean;
    children: ReactNode;
};

/** Square icon-only button used in panel headers. */
export default function IconButton({ label, onClick, pressed, quiet = false, children }: Props) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={label}
            aria-label={label}
            aria-pressed={pressed}
            className={`flex h-[30px] w-[30px] flex-none cursor-pointer items-center justify-center rounded-dio-chip border-none ${getToneClassName(pressed, quiet)}`}
        >
            {children}
        </button>
    );
}

function getToneClassName(pressed: boolean | undefined, quiet: boolean) {
    if (pressed) return 'bg-dio-subtle text-dio-primary';
    if (quiet) return 'bg-transparent text-dio-faint hover:bg-dio-subtle hover:text-dio-muted';
    return 'bg-transparent text-dio-muted hover:bg-dio-subtle';
}
