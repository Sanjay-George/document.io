import { ComponentProps, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Popover from '@/companion/Popover';
import TextButton from '@/companion/TextButton';
import { sampleNotes, sampleSteps } from '@/companion/fixtures';
import { appendReply, clampPopoverSize, editReply, removeReply } from '@/companion/helpers';
import { Note, PopoverPosition, PopoverSize, TourStep } from '@/companion/types';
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
        stepHint: { control: 'text' },
    },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Reply and Resolve update the note. Drag the header to move, the corner to resize; `placement` picks which corner. `orientation` picks the panel icon. Clear `previousStep` and `nextStep` to hide the step buttons; `stepHint` shows above them. */
export const Default: Story = {
    // Popover is position:fixed; render it relative to the story frame instead.
    decorators: [(Story) => <div className="relative h-[380px] w-[340px]">{Story()}</div>],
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

const { here, elsewhere, anyPage } = sampleSteps;
const [, findBuild, resolvedNote, promoteNote] = sampleNotes;
const longNote: Note = {
    ...findBuild,
    title: 'Check every environment before PromotionChecklistDialogController.handleSubmit runs',
    body: Array(6).fill(sampleNotes[0].body).join('\n\n'),
    source: { file: '/repo/src/environments/production/promotion/PromotionChecklistDialog.tsx', line: 1284 },
};

const variants: Record<string, Partial<ComponentProps<typeof Popover>>> = {
    'First note': { note: findBuild, previousStep: null, nextStep: here },
    'Last note': { note: findBuild, previousStep: here, nextStep: null },
    'Only note': { note: findBuild, previousStep: null, nextStep: null },
    'Both leave the page': { note: findBuild, previousStep: elsewhere, nextStep: elsewhere },
    'After clicking Next to any matching page': { note: findBuild, previousStep: here, nextStep: anyPage, stepHint: 'Open any page like /builds/* to see note 6.' },
    'Resolved, replies open': { note: resolvedNote, repliesOpen: true, previousStep: here, nextStep: here },
    'Many replies open': { note: promoteNote, repliesOpen: true },
    'Long title, text and source': { note: longNote, previousStep: elsewhere, nextStep: elsewhere },
    'Dragged wider': { note: findBuild, size: { width: 480, height: 260 }, previousStep: elsewhere, nextStep: anyPage },
};

/** What can show up on the popover, side by side. */
export const Variants: Story = {
    decorators: [(Story) => <div className="w-[1040px]">{Story()}</div>],
    render: (args) => (
        <div className="flex flex-wrap items-start gap-8">
            {Object.entries(variants).map(([name, props]) => (
                <div key={name}>
                    <div className="mb-2 text-[12px] text-dio-tertiary">{name}</div>
                    <Popover {...args} {...props} style={{ position: 'relative' }} />
                </div>
            ))}
        </div>
    ),
};

const tour = [
    { note: findBuild, page: '/deployments' },
    { note: promoteNote, page: '/deployments' },
    { note: { ...sampleNotes[4], n: 5 }, page: '/environments' },
    { note: { ...resolvedNote, n: 6, title: 'Read the build log' }, page: '/builds/*' },
];

/** A tour over three pages. The last note is on any `/builds/` page: Next asks for one, and "Open a build" stands in for the user going there. */
export const Tour: Story = {
    decorators: [(Story) => <div className="h-[440px] w-[340px]">{Story()}</div>],
    render: function Tour(args) {
        const [index, setIndex] = useState(0);
        const [waiting, setWaiting] = useState(false);
        const { note, page } = tour[index];
        const open = (to: number) => {
            setWaiting(false);
            setIndex(to);
        };
        const buildStep = (to: number): TourStep | null => {
            const step = tour[to];
            return step ? {
                title: step.note.title,
                page: step.page === page ? undefined : step.page,
                onGo: () => (step.page.includes('*') ? setWaiting(true) : open(to)),
            } : null;
        };
        return (
            <>
                <div className="mb-3 flex h-7 items-center gap-3 text-[12.5px] text-dio-secondary">
                    You are on {page.replace(/\*/g, '4210')}
                    {waiting && <TextButton label="Open a build" onClick={() => open(index + 1)} className="text-dio-primary underline" />}
                </div>
                <Popover
                    {...args}
                    note={note}
                    previousStep={buildStep(index - 1)}
                    nextStep={buildStep(index + 1)}
                    stepHint={waiting ? `Open any page like ${tour[index + 1].page} to see note ${tour[index + 1].note.n}.` : undefined}
                    style={{ position: 'relative' }}
                />
            </>
        );
    },
};
