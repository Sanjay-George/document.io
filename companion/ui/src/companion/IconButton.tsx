import { ReactNode } from 'react';

type Props = {
    /** Tooltip and accessible name. */
    label: string;
    onClick: () => void;
    /** Fainter until hovered, for secondary actions. */
    quiet?: boolean;
    children: ReactNode;
};

/** Square icon-only button used in panel headers. */
export default function IconButton({ label, onClick, quiet = false, children }: Props) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={label}
            aria-label={label}
            className={`flex h-[30px] w-[30px] flex-none cursor-pointer items-center justify-center rounded-dio-chip border-none ${getToneClassName(quiet)}`}
        >
            {children}
        </button>
    );
}

function getToneClassName(quiet: boolean) {
    if (quiet) return 'bg-transparent text-dio-faint hover:bg-dio-subtle hover:text-dio-muted';
    return 'bg-transparent text-dio-muted hover:bg-dio-subtle';
}
