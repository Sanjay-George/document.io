import { type ReactNode, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import AnchorSentenceEditor from '@/companion/AnchorSentenceEditor';
import { AnchorMeta, AnchorScope } from '@/utils/anchor';

type Fixture = { target: string; anchor: AnchorMeta; page: ReactNode };

const panel = 'rounded-[10px] border border-[#E4E6EA] p-3';
const heading = 'mb-1 text-[12px] font-semibold text-[#14171F]';
const blurb = 'blurb text-[11.5px] text-[#5A6270]';

/**
 * Three sidebar sections whose empty states look alike and share one class
 * selector — the case where what the user *meant* is only in the words.
 * "About" sits second, so a mis-ranked match visibly lands on the wrong one.
 */
const SIDEBAR: Fixture = {
    target: 'div.blurb',
    anchor: {
        selector: 'div.blurb',
        tag: 'div',
        text: 'No description, website, or topics provided.',
        context: [
            { tag: 'section', ariaLabel: 'About' },
            { tag: 'div', id: 'repos-split-pane-content' },
        ],
    },
    page: (
        <div id="repos-split-pane-content" className="space-y-2">
            <section aria-label="Releases" className={panel}>
                <div className={heading}>Releases</div>
                <div className={blurb}>No releases published</div>
            </section>
            <section aria-label="About" className={panel}>
                <div className={heading}>About</div>
                <div className={blurb}>No description, website, or topics provided.</div>
            </section>
            <section aria-label="Packages" className={panel}>
                <div className={heading}>Packages</div>
                <div className={blurb}>No packages published</div>
            </section>
        </div>
    ),
};

/** The same editor over an element the app actually named. */
const NAMED_BUTTON: Fixture = {
    target: '#start-analysis',
    anchor: {
        selector: '#start-analysis',
        tag: 'button',
        id: 'start-analysis',
        text: 'Start Analysis',
        attributes: { 'data-testid': 'analysis-btn' },
        context: [{ tag: 'section', ariaLabel: 'Product Analysis' }],
    },
    page: (
        <section aria-label="Product Analysis" className={panel}>
            <div className={heading}>Product Analysis</div>
            <button
                id="start-analysis"
                data-testid="analysis-btn"
                className="rounded-[7px] bg-dio-accent px-2 py-1 text-[11.5px] font-semibold text-white"
            >
                Start Analysis
            </button>
        </section>
    ),
};

/**
 * Stages a real host page beside the editor and hands it over as `root`, so the
 * futures are genuine resolver runs against clones of the markup on the left.
 */
function Harness({ fixture }: { fixture: Fixture }) {
    const [host, setHost] = useState<HTMLElement | null>(null);
    const [value, setValue] = useState<AnchorScope | undefined>(undefined);

    return (
        <div className="flex gap-4 font-dio-ui">
            <div ref={setHost} className="w-[240px] shrink-0">
                {fixture.page}
            </div>
            <div className="w-[380px] shrink-0 border-l border-dio-border-panel pl-4">
                {host && (
                    <AnchorSentenceEditor
                        target={fixture.target}
                        anchor={fixture.anchor}
                        value={value}
                        onChange={setValue}
                        root={host}
                    />
                )}
            </div>
        </div>
    );
}

/**
 * Anchor scope as a sentence: every phrase is a switch, and the grid under it
 * reports what the note does when the page changes — computed by re-running the
 * resolver against mutated clones of the page on the left, not scripted.
 */
const meta = {
    title: 'Companion/Components/AnchorSentenceEditor',
    component: AnchorSentenceEditor,
    args: { target: SIDEBAR.target, anchor: SIDEBAR.anchor, onChange: () => {} },
    parameters: { layout: 'padded' },
    decorators: [(Story) => <div className="bg-white p-4">{Story()}</div>],
} satisfies Meta<typeof AnchorSentenceEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Only the words tell the About blurb from its neighbours. Switch the text phrase
 * off and the readout admits it now matches three elements — and "the section is
 * renamed" flips to landing on Releases, the section that happens to come first.
 */
export const Default: Story = { render: () => <Harness fixture={SIDEBAR} /> };

/**
 * The same editor when the app named the element. The id alone survives every
 * change on offer, which is what a healthy anchor looks like.
 */
export const NamedElement: Story = { render: () => <Harness fixture={NAMED_BUTTON} /> };
