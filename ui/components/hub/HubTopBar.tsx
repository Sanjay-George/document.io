"use client";

import Link from "next/link";
import { COMPANION_URL } from "@/lib/utils";

/** Leave companionInstalled undefined while it isn't known yet. */
export default function HubTopBar({ companionInstalled }: { companionInstalled?: boolean }) {
    return (
        <header className="hub-topbar">
            <Link href="/projects" className="hub-brand">
                <span className="hub-logo"><i /></span>
                <span className="hub-brand-name">document.io</span>
                <span className="hub-brand-tag">/ hub</span>
            </Link>
            <div className="hub-spacer" />
            {companionInstalled === true && (
                <span className="hub-companion-status">
                    <i />
                    Companion installed
                </span>
            )}
            {companionInstalled === false && (
                <a href={COMPANION_URL} target="_blank" rel="noopener noreferrer" className="hub-companion-btn">
                    <i />
                    Get Companion App
                </a>
            )}
        </header>
    );
}
