import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Popover from '@/companion/Popover';
import { sampleNotes, sampleSteps } from '@/companion/fixtures';
import { appendReply, clampPopoverSize, editReply, removeReply } from '@/companion/helpers';
import { Note, PopoverPosition, PopoverSize } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';

const noop = () => {};

const meta = {
    title: 'Companion/Components/Popover',
    component: Popover,
    args: {
        note: sampleNotes[3],
        onClose: noop,
        onToggleReplies: noop,
        onOpenPanel: noop,
        orientation: PanelOrientation.VERTICAL,
        onEdit: noop,
        onReanchor: noop,
        onDelete: noop,
        onReply: noop,
        onEditReply: noop,
        onDeleteReply: noop,
        onToggleResolved: noop,
        previousStep: sampleSteps.here,
        nextStep: sampleSteps.elsewhere,
        onResize: noop,
        onMove: noop,
        style: { position: 'absolute', left: 0, top: 0 },
    },
    argTypes: {
        orientation: { control: 'inline-radio', options: Object.values(PanelOrientation) },
        placement: { control: 'inline-radio', options: ['below', 'above'] },
    },
    // Popover is position:fixed; render it relative to the story frame instead.
    decorators: [(Story) => <div className="relative h-[380px] w-[340px]">{Story()}</div>],
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Reply and Resolve update the note. Drag the header to move, the corner to resize; `placement` picks which corner. `orientation` picks the panel icon. Clear `previousStep` and `nextStep` to hide the step buttons; `stepHint` shows above them. */
export const Default: Story = {
    render: function Conversation(args) {
        const [note, setNote] = useState<Note>(args.note);
        const [repliesOpen, setRepliesOpen] = useState(false);
        const [size, setSize] = useState<PopoverSize | null>(null);
        const [position, setPosition] = useState<PopoverPosition | null>(null);
        return (
            <Popover
                {...args}
                note={note}
                repliesOpen={repliesOpen}
                size={size}
                style={position ? { position: 'fixed', ...position } : args.style}
                onMove={setPosition}
                onResize={(dragged) => setSize(clampPopoverSize(dragged))}
                onToggleReplies={() => setRepliesOpen((v) => !v)}
                onReply={(text) => setNote((n) => appendReply(n, text))}
                onEditReply={(replyId, text) => setNote((n) => editReply(n, replyId, text))}
                onDeleteReply={(replyId) => setNote((n) => removeReply(n, replyId))}
                onToggleResolved={() => setNote((n) => ({ ...n, resolved: !n.resolved }))}
            />
        );
    },
};
