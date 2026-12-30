"use client";

import "../hub.css";
import HubTopBar from "@/components/hub/HubTopBar";
import { HubToastProvider } from "@/components/hub/toast";
import { useCompanionInstalled } from "@/lib/companion";

export default function Layout({ children }: { children: React.ReactNode }) {
    const companionInstalled = useCompanionInstalled();

    return (
        <div className="hub-scope">
            <HubToastProvider>
                <HubTopBar companionInstalled={companionInstalled} />
                {children}
            </HubToastProvider>
        </div>
    );
}
