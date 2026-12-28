import { AlertTriangleIcon } from '@/companion/icons';

type Props = {
    /** Warn above notes loaded earlier, instead of filling the empty panel. */
    hasNotes: boolean;
    /** Omit where there are no settings (dev). */
    onOpenSettings?: () => void;
};

/** Says the notes couldn't be loaded, and offers Settings. */
export default function LoadError({ hasNotes, onOpenSettings }: Props) {
    if (hasNotes) {
        return (
            <div role="alert" className="mb-2 mt-1 rounded-dio-button border border-dio-danger-border bg-dio-danger-bg px-3 py-2.5 text-[12.5px] leading-[1.45] text-dio-danger">
                Can&apos;t reach the API. These notes may be out of date.{' '}
                {onOpenSettings && (
                    <button
                        type="button"
                        onClick={onOpenSettings}
                        className="cursor-pointer border-none bg-transparent p-0 font-dio-ui font-semibold text-dio-danger underline"
                    >
                        Settings
                    </button>
                )}
            </div>
        );
    }

    return (
        <div role="alert" className="animate-dio-fade px-[22px] pb-5 pt-11 text-center">
            <div className="mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-dio-container bg-dio-danger-bg">
                <AlertTriangleIcon size={24} strokeWidth={1.8} className="text-dio-danger-2" />
            </div>
            <div className="mt-4 text-[15.5px] font-semibold text-dio-primary">Can&apos;t reach the API</div>
            <div className="mx-auto mt-[7px] max-w-[250px] text-[13px] leading-[1.5] text-dio-secondary">
                Your notes couldn&apos;t be loaded. Check that document.io is running and the address in Settings is right.
            </div>
            {onOpenSettings && (
                <button
                    type="button"
                    onClick={onOpenSettings}
                    className="mt-[18px] inline-flex h-10 cursor-pointer items-center rounded-dio-button border-none bg-dio-ink px-5 text-[13.5px] font-semibold text-white hover:bg-black"
                >
                    Open Settings
                </button>
            )}
        </div>
    );
}
