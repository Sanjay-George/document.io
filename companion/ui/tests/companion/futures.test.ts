import { afterEach, describe, expect, it } from 'vitest';
import { type AnchorMeta } from '@/utils/anchor';
import { anchorFutures } from '@/companion/futures';
import { sentenceOn, sentenceParts, sentenceScope } from '@/companion/helpers';
import { byText, mount, resetDom } from '../support/dom';

/**
 * The perturbation harness behind the composer's "if the page changes" grid.
 * Each future is the real resolver run against a clone of the page with one
 * thing altered, so an outcome here is a claim about the resolver, not a label.
 */

afterEach(resetDom);

/** Three lookalike sidebar sections sharing one class selector. "About" sits
 *  second, so a mis-ranked match lands somewhere visibly wrong. */
const SIDEBAR = `
    <div id="pane">
        <section aria-label="Releases"><div class="blurb">No releases published</div></section>
        <section aria-label="About"><div class="blurb">No description provided.</div></section>
        <section aria-label="Packages"><div class="blurb">No packages published</div></section>
    </div>
`;

const BLURB: AnchorMeta = {
    selector: 'div.blurb',
    tag: 'div',
    text: 'No description provided.',
    context: [{ tag: 'section', ariaLabel: 'About' }, { tag: 'div', id: 'pane' }],
};

/** Outcome by future, so a test names only the change it cares about. */
function outcomes(anchor: AnchorMeta, on: string[], target = 'div.blurb') {
    const el = byText('div', 'No description provided.');
    const futures = anchorFutures(target, anchor, sentenceScope(anchor, on), el, document.body);
    return Object.fromEntries(futures.map((f) => [f.kind, f.outcome]));
}

describe('the harness leaves the live page untouched', () => {
    it('removes its probe attribute even though the clone keeps the mutation', () => {
        mount(SIDEBAR);
        const el = byText('div', 'No description provided.');
        const before = document.body.innerHTML;

        anchorFutures('div.blurb', BLURB, sentenceScope(BLURB, ['text']), el, document.body);

        expect(document.body.innerHTML).toBe(before);
        expect(document.querySelector('[data-docio-probe]')).toBeNull();
    });
});

describe('anchoring by the words', () => {
    it('survives everything except the words changing', () => {
        mount(SIDEBAR);
        expect(outcomes(BLURB, ['text'])).toEqual({
            none: 'found',
            // The text is the only required signal, so a rewrite leaves nothing
            // to match and recovery has no strong signal to fall back to.
            text: 'breaks',
            context: 'found',
            move: 'found',
        });
    });
});

describe('anchoring by the section instead', () => {
    it('survives a rewrite but not a rename or a move', () => {
        mount(SIDEBAR);
        expect(outcomes(BLURB, ['ctx:0'])).toEqual({
            none: 'found',
            text: 'found',
            context: 'breaks',
            move: 'breaks',
        });
    });
});

describe('anchoring by nothing at all', () => {
    it('lands on the first lookalike even with the page unchanged', () => {
        mount(SIDEBAR);
        // Nothing gates and nothing ranks, so document order decides — and the
        // About blurb is the second of three.
        expect(outcomes(BLURB, []).none).toBe('wrong');
    });
});

describe('an element the app named', () => {
    const BUTTON: AnchorMeta = {
        selector: '#start-analysis',
        tag: 'button',
        id: 'start-analysis',
        text: 'Start Analysis',
        context: [{ tag: 'section', ariaLabel: 'Product Analysis' }],
    };

    it('survives every change on offer', () => {
        mount(`
            <section aria-label="Product Analysis">
                <button id="start-analysis">Start Analysis</button>
            </section>
        `);
        const el = document.getElementById('start-analysis')!;
        const futures = anchorFutures(
            '#start-analysis',
            BUTTON,
            sentenceScope(BUTTON, ['id']),
            el,
            document.body,
        );
        expect(futures.map((f) => f.outcome)).toEqual(['found', 'found', 'found', 'found']);
    });
});

describe('futures that cannot happen are left out', () => {
    it('drops the rewrite when the element has no text to rewrite', () => {
        mount(`<div id="pane"><section aria-label="About"><img class="blurb" alt="" /></section></div>`);
        const el = document.querySelector<HTMLElement>('img.blurb')!;
        const anchor: AnchorMeta = { selector: 'img.blurb', tag: 'img', context: [{ tag: 'section', ariaLabel: 'About' }] };
        const kinds = anchorFutures('img.blurb', anchor, sentenceScope(anchor, []), el, document.body).map(
            (f) => f.kind,
        );
        expect(kinds).not.toContain('text');
    });
});

describe('the sentence names what a reader would say, and nothing else', () => {
    it('offers the words and the surroundings, never the tag or the position', () => {
        mount(SIDEBAR);
        expect(sentenceParts(BLURB).map((s) => s.key)).toEqual(['text', 'ctx:0', 'ctx:1']);
    });

    it('starts on the strongest signal, which is what resolution already does', () => {
        expect(sentenceOn(BLURB)).toEqual(['text']);
    });

    it('leaves structural signals ranking rather than gating', () => {
        // `tag` is never a phrase, so switching every phrase off must not
        // promote it into the gate — it stays a tie-breaker.
        expect(sentenceScope(BLURB, [])).toMatchObject({ tag: 'hint', text: 'ignored', 'ctx:0': 'ignored' });
    });

    it('reads a stored scope back as the phrases it switched on', () => {
        expect(sentenceOn(BLURB, sentenceScope(BLURB, ['ctx:0']))).toEqual(['ctx:0']);
    });
});
