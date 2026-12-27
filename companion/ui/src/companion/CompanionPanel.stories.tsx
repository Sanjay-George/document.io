import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import CompanionPanel from '@/companion/CompanionPanel';
import { Mode, Note, Tab } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';
import { noteSetTitle, sampleNotes } from '@/companion/fixtures';
import { appendReply, editReply, removeReply } from '@/companion/helpers';

const noop = () => {};

const meta = {
    title: 'Companion/Components/CompanionPanel',
    component: CompanionPanel,
    parameters: { layout: 'fullscreen' },
    args: {
        title: noteSetTitle,
        mode: 'view',
        onModeChange: noop,
        tab: 'page',
        onTabChange: noop,
        onMinimize: noop,
        countAll: sampleNotes.length,
        notes: [],
        selectedId: null,
        onSelect: noop,
        onToggleReplies: noop,
        onEdit: noop,
        onDelete: noop,
        onReanchor: noop,
        onReply: noop,
        onEditReply: noop,
        onDeleteReply: noop,
        onToggleResolved: noop,
    },
    // Stage that works for both docks: right-aligned when vertical, bottom when horizontal.
    decorators: [(Story) => <div className="flex h-screen flex-col items-end justify-end bg-[#F5F6FB]">{Story()}</div>],
} satisfies Meta<typeof CompanionPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

const onPage = (notes: Note[], tab: Tab) =>
    tab === 'all' ? notes : notes.filter((n) => n.onPage !== false);

/** Live panel — mode, scope tab, selection and dock all drive real state. */
function Harness({
    notes = sampleNotes,
    initialOrientation = PanelOrientation.VERTICAL,
}: {
    notes?: Note[];
    initialOrientation?: PanelOrientation;
}) {
    const [mode, setMode] = useState<Mode>('view');
    const [tab, setTab] = useState<Tab>('page');
    const [selectedId, setSelectedId] = useState<string | null>('a4');
    const [repliesOpen, setRepliesOpen] = useState(false);
    const [orientation, setOrientation] = useState<PanelOrientation>(initialOrientation);
    const [list, setList] = useState(notes);
    const update = (id: string, change: (note: Note) => Note) =>
        setList((prev) => prev.map((n) => (n.id === id ? change(n) : n)));
    return (
        <CompanionPanel
            title={noteSetTitle}
            mode={mode}
            onModeChange={setMode}
            tab={tab}
            onTabChange={setTab}
            onMinimize={noop}
            countAll={list.length}
            notes={onPage(list, tab)}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
            repliesOpen={repliesOpen}
            onToggleReplies={() => setRepliesOpen((v) => !v)}
            onOpenPopup={noop}
            onEdit={noop}
            onDelete={noop}
            onReanchor={noop}
            onReply={(id, text) => update(id, (n) => appendReply(n, text))}
            onEditReply={(id, replyId, text) => update(id, (n) => editReply(n, replyId, text))}
            onDeleteReply={(id, replyId) => update(id, (n) => removeReply(n, replyId))}
            onToggleResolved={(id) => update(id, (n) => ({ ...n, resolved: !n.resolved }))}
            onOpen={noop}
            onMoveUp={noop}
            onMoveDown={noop}
            firstNoteId={notes[0]?.id}
            lastNoteId={notes[notes.length - 1]?.id}
            orientation={orientation}
            onOrientationChange={setOrientation}
        />
    );
}

/** Toggle Read/Annotate and the scope tabs in the header to reach those states. */
export const Default: Story = { render: () => <Harness /> };

/** Docked to the bottom, full width — cards flow into a responsive grid. */
export const HorizontalDock: Story = {
    render: () => <Harness initialOrientation={PanelOrientation.HORIZONTAL} />,
};
