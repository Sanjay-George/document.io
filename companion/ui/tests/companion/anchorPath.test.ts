import { describe, expect, it } from 'vitest';
import {
    type PathStep,
    defaultAnchorPath,
    describeAnchorPath,
    pathVerdict,
    stableRootIndex,
    visibleFrom,
} from '@/companion/helpers';

/**
 * The DOM chain ↔ editor codec behind `AnchorPathEditor`. The chain is captured
 * root-first and never edited; every decision lives in the `AnchorPath` beside it.
 */

/** A GitHub repo sidebar: id'd shells, then anonymous layout wrappers. */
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

describe('the default path roots at the nearest ancestor worth pinning', () => {
    it('prefers an id over the landmark and the wrappers above it', () => {
        // #repos-split-pane-content is index 5 — nearer than the two id'd shells.
        expect(stableRootIndex(ABOUT_BLURB, 7)).toBe(5);
    });

    it('settles for a landmark when no id sits above the target', () => {
        const grid: PathStep[] = [
            { tag: 'body' },
            { tag: 'div', nth: 1 },
            { tag: 'div', role: 'grid' },
            { tag: 'th', text: 'Commonality' },
        ];
        expect(stableRootIndex(grid, 3)).toBe(2);
    });

    it('reports no root at all rather than pinning inside <body>', () => {
        const anonymous: PathStep[] = [{ tag: 'body' }, { tag: 'div' }, { tag: 'span', text: 'Total' }];
        expect(stableRootIndex(anonymous, 2)).toBe(-1);
    });
});

describe('a fresh path is tight at the root and loose in between', () => {
    const path = defaultAnchorPath(ABOUT_BLURB);

    it('collapses everything above the root into one deep step', () => {
        expect(path.states.slice(0, 5)).toEqual(['deep', 'deep', 'deep', 'deep', 'deep']);
        expect(visibleFrom(path)).toBe(5);
    });

    it('pins the root and leaves the anonymous wrapper below it loose', () => {
        expect(path.states[5]).toBe('exact'); // #repos-split-pane-content
        expect(path.states[6]).toBe('any'); // the nth-only wrapper
    });

    it('identifies the target by its text, not by its tag or its position', () => {
        expect(path.identity).toEqual(['text']);
    });

    it('collapses the whole chain when nothing is worth rooting at', () => {
        const anonymous: PathStep[] = [{ tag: 'body' }, { tag: 'div' }, { tag: 'span', text: 'Total' }];
        expect(defaultAnchorPath(anonymous).states.slice(0, 2)).toEqual(['deep', 'deep']);
    });
});

describe('retargeting to an anonymous element falls back to its position', () => {
    it('uses nth when the element carries no name of its own', () => {
        // Anchoring to the wrapper at index 6, which has only `nth: 2`.
        const path = defaultAnchorPath(ABOUT_BLURB.slice(0, 7));
        expect(path.identity).toEqual(['nth']);
        expect(describeAnchorPath(path)).toBe('Finds the 2nd div inside #repos-split-pane-content.');
    });

    it('leaves the element unidentifiable when it has no position either', () => {
        const path = defaultAnchorPath([{ tag: 'body' }, { tag: 'div', id: 'root' }, { tag: 'div' }]);
        expect(path.identity).toEqual([]);
        expect(pathVerdict(path)).toEqual({ text: 'Nothing tells it from its siblings.', risky: true });
    });
});

describe('the sentence names only the levels that are pinned', () => {
    const path = defaultAnchorPath(ABOUT_BLURB);

    it('names the root and skips the loose wrapper under it', () => {
        expect(describeAnchorPath(path)).toBe(
            'Finds “No description, website, or topics provided.” inside #repos-split-pane-content.',
        );
    });

    it('nests outward when more than one level is pinned', () => {
        // Pin the wrapper too: it becomes the nearest, the root the outer one.
        const states = [...path.states];
        states[6] = 'exact';
        expect(describeAnchorPath({ ...path, states })).toBe(
            'Finds “No description, website, or topics provided.” inside the div, ' +
                'itself inside #repos-split-pane-content.',
        );
    });

    it('says so plainly when no level is pinned at all', () => {
        const states = path.states.map((s, i) => (i < path.targetIndex ? ('deep' as const) : s));
        expect(describeAnchorPath({ ...path, states })).toBe(
            'Finds “No description, website, or topics provided.” anywhere on the page.',
        );
    });
});

describe('the verdict weighs slack against a stable root', () => {
    const path = defaultAnchorPath(ABOUT_BLURB);

    it('approves a stable root with loose levels under it', () => {
        expect(pathVerdict(path)).toEqual({ text: 'Survives most page changes.', risky: false });
    });

    it('warns when every level is pinned, leaving no slack', () => {
        const states = path.states.map(() => 'exact' as const);
        expect(pathVerdict({ ...path, states })).toEqual({
            text: 'Breaks when the page is restructured.',
            risky: true,
        });
    });

    it('warns when a landmark is the only thing holding the path', () => {
        // role=grid is worth rooting at, but an app can move a grid wholesale.
        const grid = defaultAnchorPath([
            { tag: 'body' },
            { tag: 'div', role: 'grid' },
            { tag: 'th', text: 'Commonality' },
        ]);
        expect(pathVerdict(grid)).toEqual({ text: 'May land on a lookalike.', risky: true });
    });
});
