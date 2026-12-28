import { DocumentationChoice } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';
import PanelHeader from '@/companion/PanelHeader';
import IconButton from '@/companion/IconButton';
import DockButton from '@/companion/DockButton';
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
    /** Omit to hide the dock button. */
    onOrientationChange?: (orientation: PanelOrientation) => void;
    /** Fill the parent (resizable dock) instead of the fixed 376px width. */
    fill?: boolean;
};

/**
 * The panel when the companion was opened from the toolbar and no documentation
 * is chosen yet: asks which notes to show on this site.
 */
export default function DocumentationPicker({ choice, loading = false, onMinimize, onOpenSettings, orientation, onOrientationChange, fill = false }: Props) {
    return (
        <aside className={`z-40 flex flex-none flex-col border-dio-border-panel bg-white font-dio-ui ${getDockClassName(orientation, fill)}`}>
            <PanelHeader
                title="Which notes do you want to see?"
                subtitle={choice.site}
                actions={
                    <>
                        {onOpenSettings && (
                            <IconButton label="Settings" onClick={onOpenSettings} quiet>
                                <SettingsIcon size={16} />
                            </IconButton>
                        )}
                        {orientation && onOrientationChange && (
                            <DockButton orientation={orientation} onOrientationChange={onOrientationChange} />
                        )}
                        <IconButton label="Minimize" onClick={onMinimize}>
                            <MinimizeIcon size={16} />
                        </IconButton>
                    </>
                }
            />
            <div className="flex-1 overflow-y-auto px-[14px] pb-[18px]">
                {!loading && <DocumentationList {...choice} />}
            </div>
        </aside>
    );
}
