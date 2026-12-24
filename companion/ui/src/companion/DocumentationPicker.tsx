import { DocumentationChoice } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';
import BrandGlyph from '@/companion/BrandGlyph';
import DocumentationList from '@/companion/DocumentationList';
import { MinimizeIcon, SettingsIcon } from '@/companion/icons';
import { getDockClassName } from '@/companion/helpers';

type Props = {
    choice: DocumentationChoice;
    /** Still fetching the list: show nothing rather than "no documentation". */
    loading?: boolean;
    onMinimize: () => void;
    /** Shows the settings button; omit where there are no settings (dev). */
    onOpenSettings?: () => void;
    orientation?: PanelOrientation;
    /** Fill the parent (resizable dock) instead of the fixed 376px width. */
    fill?: boolean;
};

/**
 * The panel when the companion was opened from the toolbar and no documentation
 * is chosen yet: asks which notes to show on this site.
 */
export default function DocumentationPicker({ choice, loading = false, onMinimize, onOpenSettings, orientation, fill = false }: Props) {
    const iconBtn =
        'flex h-[30px] w-[30px] flex-none cursor-pointer items-center justify-center rounded-dio-chip border-none bg-transparent text-dio-muted hover:bg-dio-subtle';

    return (
        <aside className={`z-40 flex flex-none flex-col border-dio-border-panel bg-white font-dio-ui ${getDockClassName(orientation, fill)}`}>
            <div className="flex items-start justify-between gap-[10px] px-[18px] pb-[13px] pt-4">
                <div>
                    <div className="mb-[7px] flex items-center gap-[7px]">
                        <BrandGlyph size={8} className="text-dio-accent" />
                        <span className="font-dio-mono text-[11px] font-medium tracking-[.02em] text-dio-faint">document.io</span>
                    </div>
                    <h1 className="m-0 text-[16.5px] font-semibold leading-[1.25] tracking-[-.01em] text-dio-primary">
                        Which notes do you want to see?
                    </h1>
                    <div className="mt-[5px] text-[12px] text-dio-secondary">{choice.site}</div>
                </div>
                <div className="flex flex-none items-center gap-0.5">
                    {onOpenSettings && (
                        <button type="button" onClick={onOpenSettings} title="Settings" aria-label="Settings" className={iconBtn}>
                            <SettingsIcon size={16} />
                        </button>
                    )}
                    <button type="button" onClick={onMinimize} title="Minimize" aria-label="Minimize" className={iconBtn}>
                        <MinimizeIcon size={16} />
                    </button>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto px-[14px] pb-[18px]">
                {!loading && <DocumentationList {...choice} />}
            </div>
        </aside>
    );
}
