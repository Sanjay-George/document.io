import { useState } from 'react';
import { DocumentationChoice } from '@/companion/types';
import { CheckIcon } from '@/companion/icons';

/**
 * Documentations on this site, with a search box: those with notes on this page
 * first, then the rest. Shared by the "choose first" screen and the title switcher.
 */
export default function DocumentationList({ documentations, currentId, onPick, site, loadFailed = false }: DocumentationChoice) {
    const [query, setQuery] = useState('');
    const matching = documentations.filter((d) => d.title.toLowerCase().includes(query.trim().toLowerCase()));
    const groups = [
        { label: 'Notes on this page', docs: matching.filter((d) => d.notesHere > 0) },
        { label: `Notes on other ${site} pages`, docs: matching.filter((d) => d.notesHere === 0) },
    ].filter((g) => g.docs.length > 0);

    const failedText = <p className="px-2 py-3 text-[13px] text-dio-danger">Couldn't load this site's documentations.</p>;

    if (documentations.length === 0) {
        return loadFailed ? (
            failedText
        ) : (
            <p className="px-2 py-6 text-center text-[13px] leading-[1.5] text-dio-secondary">
                No documentation on this site yet. Create one in the Hub.
            </p>
        );
    }

    return (
        <div className="flex flex-col">
            {loadFailed && failedText}
            <label className="flex items-center gap-2 rounded-dio-control border border-dio-border-field bg-dio-subtle-2 px-[11px] py-[9px]">
                <span className="sr-only">Find documentation</span>
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Find documentation"
                    className="min-w-0 flex-1 border-none bg-transparent text-[13px] text-dio-primary outline-none placeholder:text-dio-tertiary"
                />
            </label>

            {groups.length === 0 && <p className="px-2 py-4 text-[13px] text-dio-secondary">No match.</p>}

            {groups.map((group) => (
                <div key={group.label}>
                    <div className="mx-2 mb-1.5 mt-[14px] font-dio-mono text-[10.5px] font-medium uppercase tracking-[.04em] text-dio-secondary">
                        {group.label}
                    </div>
                    {group.docs.map((doc) => (
                        <button
                            key={doc.id}
                            type="button"
                            onClick={() => onPick(doc.id)}
                            aria-current={doc.id === currentId || undefined}
                            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-dio-chip border-none px-2.5 py-[9px] text-left ${
                                doc.id === currentId ? 'bg-dio-tint-orange' : 'bg-transparent hover:bg-dio-subtle'
                            }`}
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block text-[13.5px] font-semibold leading-[1.3] text-dio-primary">{doc.title}</span>
                                {doc.projectTitle && (
                                    <span className="mt-0.5 block text-[12px] text-dio-secondary">{doc.projectTitle}</span>
                                )}
                            </span>
                            {doc.id === currentId && <CheckIcon size={16} className="flex-none text-dio-accent-ink" />}
                        </button>
                    ))}
                </div>
            ))}
        </div>
    );
}
