"use client";

import Link from "next/link";
import { COMPANION_URL } from "@/lib/utils";

export default function HubTopBar() {
    return (
        <header className="hub-topbar">
            <Link href="/projects" className="hub-brand">
                <span className="hub-logo"><i /></span>
                <span className="hub-brand-name">document.io</span>
                <span className="hub-brand-tag">/ hub</span>
            </Link>
            <div className="hub-spacer" />
            <a href={COMPANION_URL} target="_blank" rel="noopener noreferrer" className="hub-companion-btn">
                <i />
                Get Companion App
            </a>
        </header>
    );
}
