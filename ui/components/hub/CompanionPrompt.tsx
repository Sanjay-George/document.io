"use client";

import { X } from "lucide-react";
import { COMPANION_URL } from "@/lib/utils";
import HubModal from "./HubModal";

/** Asks to install the companion before a documentation opens without it. */
export default function CompanionPrompt({
    open,
    onClose,
    onOpenAnyway,
    onHiddenChange,
}: {
    open: boolean;
    onClose: () => void;
    onOpenAnyway: () => void;
    /** Called when "Don't show this again" is ticked or unticked. */
    onHiddenChange: (hidden: boolean) => void;
}) {
    return (
        <HubModal open={open} onClose={onClose} variant="install">
            <button className="hub-modal-x hub-install-x" onClick={onClose} aria-label="Close">
                <X size={16} />
            </button>
            <div className="hub-install-icon">
                <i />
            </div>
            <div className="hub-install-title">Install the companion to see your notes</div>
            <p className="hub-install-body">
                Notes show up through the document.io browser extension. Without it, this page opens with no notes or
                panel.
            </p>
            <p className="hub-install-body">Already installed? Reload it, then this tab.</p>
            <a className="hub-install-cta" href={COMPANION_URL} target="_blank" rel="noopener noreferrer">
                Install companion
            </a>
            <button className="hub-install-later" onClick={onOpenAnyway}>
                Open anyway
            </button>
            <label className="hub-install-hide">
                <input type="checkbox" onChange={(e) => onHiddenChange(e.target.checked)} />
                Don&apos;t show this again
            </label>
        </HubModal>
    );
}
