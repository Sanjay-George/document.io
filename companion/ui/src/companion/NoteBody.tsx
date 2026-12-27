import { renderMarkdown } from '@/companion/markdown';
import { contextLabel } from '@/companion/helpers';
import { Note } from '@/companion/types';
import { CodeIcon, TargetIcon } from '@/companion/icons';
import { SourceRef } from '@/models/annotations';

type Props = {
    note: Pick<Note, 'type' | 'selector' | 'url' | 'body' | 'source'>;
    /** Show the selector/URL context line above the body. */
    showContext?: boolean;
};

/**
 * The context line + rendered Markdown body shared by the expanded card and the
 * in-context popover.
 */
export default function NoteBody({ note, showContext = true }: Props) {
    return (
        <>
            {showContext && (
                <div className="mb-[11px] flex items-center gap-1.5 text-[11.5px] text-dio-faint">
                    <TargetIcon size={12} className="flex-none" />
                    <span className="min-w-0 flex-1 truncate" title={contextLabel(note)}>
                        {contextLabel(note)}
                    </span>
                </div>
            )}
            <div className="break-words text-[13.5px] leading-[1.65] text-dio-body [&>*:last-child]:mb-0">
                {renderMarkdown(note.body)}
            </div>
            {note.source && <SourceLink source={note.source} />}
        </>
    );
}

/** The note's source file; opens it in VS Code at the line. */
function SourceLink({ source }: { source: SourceRef }) {
    const line = source.line ? `:${source.line}` : '';
    const label = source.file.split(/[\\/]/).slice(-2).join('/') + line;
    return (
        <a
            href={`vscode://file${source.file.startsWith('/') ? '' : '/'}${source.file}${line}`}
            title={source.file + line}
            onClick={(e) => e.stopPropagation()}
            className="mt-[11px] flex items-center gap-1.5 font-dio-mono text-[11.5px] text-dio-faint hover:text-dio-primary"
        >
            <CodeIcon size={12} className="flex-none" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
        </a>
    );
}
