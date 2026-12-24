import { useState } from 'react';
import { DocumentationChoice, Mode, Tab } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';
import PanelHeader from '@/companion/PanelHeader';
import IconButton from '@/companion/IconButton';
import SegmentedControl from '@/companion/SegmentedControl';
import ScopeTabs from '@/companion/ScopeTabs';
import DocumentationList from '@/companion/DocumentationList';
import { ChevronDownIcon, ChevronUpIcon, LayoutHorizontalIcon, LayoutVerticalIcon, MinimizeIcon, SettingsIcon } from '@/companion/icons';

type Props = {
    /** The active note-set title shown under the wordmark. */
    title: string;
    mode: Mode;
    onModeChange: (mode: Mode) => void;
    onMinimize: () => void;
    tab: Tab;
    onTabChange: (tab: Tab) => void;
    countAll: number;
    /** Read-only export view: hide the mode toggle and scope tabs. */
    readOnly?: boolean;
    /** Current dock orientation; omit to hide the orientation toggle. */
    orientation?: PanelOrientation;
    onOrientationChange?: (orientation: PanelOrientation) => void;
    /** Lets the title switch documentation; omit for a plain title. */
    choice?: DocumentationChoice;
    /** Shows the settings button; omit where there are no settings (export, dev). */
    onOpenSettings?: () => void;
};

/**
 * Fixed header of the docked panel: brand row + title, then the mode toggle and
 * (in Read mode) the scope tabs (README §1).
 */
export default function CompanionPanelHeader({
    title,
    mode,
    onModeChange,
    onMinimize,
    tab,
    onTabChange,
    countAll,
    readOnly = false,
    orientation,
    onOrientationChange,
    choice,
    onOpenSettings,
}: Props) {
    const [switching, setSwitching] = useState(false);
    const switchChoice = readOnly ? undefined : choice;
    const heading = switchChoice ? (
        <button
            type="button"
            onClick={() => setSwitching((open) => !open)}
            aria-expanded={switching}
            title="Switch documentation"
            className={`-mx-1.5 -my-1 flex cursor-pointer items-center gap-1.5 rounded-dio-chip border-none px-1.5 py-1 text-left ${
                switching ? 'bg-dio-subtle' : 'bg-transparent hover:bg-dio-subtle'
            }`}
        >
            <span>{title}</span>
            {switching ? (
                <ChevronUpIcon size={16} className="flex-none text-dio-primary" />
            ) : (
                <ChevronDownIcon size={16} className="flex-none text-dio-secondary" />
            )}
        </button>
    ) : (
        title
    );

    return (
        <PanelHeader
            title={heading}
            actions={
                <>
                    {onOpenSettings && (
                        <IconButton label="Settings" onClick={onOpenSettings} quiet>
                            <SettingsIcon size={16} />
                        </IconButton>
                    )}
                    {orientation && onOrientationChange && (
                        <>
                            <IconButton
                                label="Dock right"
                                onClick={() => onOrientationChange(PanelOrientation.VERTICAL)}
                                pressed={orientation === PanelOrientation.VERTICAL}
                                quiet
                            >
                                <LayoutVerticalIcon size={16} />
                            </IconButton>
                            <IconButton
                                label="Dock bottom"
                                onClick={() => onOrientationChange(PanelOrientation.HORIZONTAL)}
                                pressed={orientation === PanelOrientation.HORIZONTAL}
                                quiet
                            >
                                <LayoutHorizontalIcon size={16} />
                            </IconButton>
                        </>
                    )}
                    <IconButton label="Minimize" onClick={onMinimize}>
                        <MinimizeIcon size={16} />
                    </IconButton>
                </>
            }
        >
            {switchChoice && switching && (
                <>
                    <button
                        type="button"
                        aria-label="Close documentation list"
                        onClick={() => setSwitching(false)}
                        className="fixed inset-0 z-10 cursor-default border-none bg-transparent"
                    />
                    <div className="absolute inset-x-3 top-full z-20 -mt-1.5 max-h-[420px] overflow-y-auto rounded-dio-container border border-dio-border-panel bg-white p-2.5 shadow-dio-popover">
                        <DocumentationList
                            {...switchChoice}
                            onPick={(id) => {
                                setSwitching(false);
                                switchChoice.onPick(id);
                            }}
                        />
                    </div>
                </>
            )}

            {!readOnly && (
                <div className="mt-[14px] flex items-center justify-between">
                    <SegmentedControl value={mode} onChange={onModeChange} />
                    {mode === 'view' && <ScopeTabs value={tab} onChange={onTabChange} countAll={countAll} />}
                </div>
            )}
        </PanelHeader>
    );
}
