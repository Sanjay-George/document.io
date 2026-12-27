"use client";

import { Search } from "lucide-react";

export default function SearchInput({
    value,
    onChange,
    label,
}: {
    value: string;
    onChange: (value: string) => void;
    label: string;
}) {
    return (
        <div className="hub-search-wrap">
            <Search size={14} className="hub-search-icon" />
            <input
                type="search"
                className="hub-search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={`${label}…`}
                aria-label={label}
            />
        </div>
    );
}
