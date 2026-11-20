import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import AnchorPathEditor from '@/companion/AnchorPathEditor';
import { AnchorPath, PathStep } from '@/companion/helpers';

/** A GitHub repo sidebar: several id'd shells, then anonymous layout wrappers. */
const ABOUT_BLURB: PathStep[] = [
    { tag: 'body' },
    { tag: 'div', testid: 'application-main' },
    { tag: 'div', id: 'js-repo-pjax-container' },
    { tag: 'turbo-frame', id: 'repo-content-turbo-frame' },
    { tag: 'div', nth: 1 },
    { tag: 'div', id: 'repos-split-pane-content' },
    { tag: 'div', nth: 2 },
    { tag: 'div', text: 'No description, website, or topics provided.' },
];

/** The brittle case: a grid header cell with no id anywhere above it. */
const HEADER_CELL: PathStep[] = [
    { tag: 'body' },
    { tag: 'div', nth: 1 },
    { tag: 'div', role: 'grid' },
    { tag: 'div', nth: 1 },
    { tag: 'th', text: 'Commonality', nth: 1 },
];

/** Holds the path so the levels are live — the line below echoes the result. */
function Harness({ steps }: { steps: PathStep[] }) {
    const [value, setValue] = useState<AnchorPath | undefined>(undefined);
    return <AnchorPathEditor steps={steps} value={value} onChange={setValue} />;
}

/**
 * Anchor by DOM path. The chain from the element's nearest stable ancestor down
 * to the element is laid out as a tree; each level cycles between having to be
 * that exact element, being any single element, and collapsing into any number of
 * levels. `⌖` on hover promotes a level to be the anchored element, and the
 * anchored level's own identity signals toggle on and off underneath.
 */
const meta = {
    title: 'Companion/Components/AnchorPathEditor',
    component: AnchorPathEditor,
    args: { steps: ABOUT_BLURB, onChange: () => {} },
    argTypes: {
        steps: { control: 'object', description: 'Ancestor chain captured at pick time, root-first.' },
    },
    render: ({ steps }) => <Harness key={JSON.stringify(steps)} steps={steps} />,
    decorators: [(Story) => <div className="w-[380px] bg-white p-4 font-dio-ui">{Story()}</div>],
} satisfies Meta<typeof AnchorPathEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The default lands on `#repos-split-pane-content` — the nearest ancestor an app
 * is unlikely to rename — collapses the four shells above it, and leaves the
 * layout wrapper in between loose.
 */
export const Default: Story = {};

/**
 * Nothing stable anywhere above the cell, so every level is a guess and the
 * verdict says so no matter how the levels are set.
 */
export const NoStableAncestor: Story = { args: { steps: HEADER_CELL } };
