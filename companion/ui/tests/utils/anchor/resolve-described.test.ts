import { afterEach, describe, expect, it } from 'vitest';
import { resolveAnchoredElement } from '@/utils/anchor';
import { byText, mount, resetDom } from '../../support/dom';

/**
 * Anchors a harness writes from code alone: no captured selector, just the
 * rendered tag plus whatever identity the code shows. The MCP server sends the
 * tag (or `#id`) as the selector, so the resolver's identity gate does the work.
 */

afterEach(resetDom);

const toolbar = `
    <button>Cancel</button>
    <button>Place order</button>
    <button data-testid="save-draft">Save</button>`;

describe('resolveAnchoredElement — anchors described from code', () => {
    it('picks the element whose visible text matches among same-tag siblings', () => {
        mount(toolbar);
        const el = resolveAnchoredElement('button', { selector: 'button', tag: 'button', text: 'Place order' });
        expect(el).toBe(byText('button', 'Place order'));
    });

    it('picks the element by test id even when its text differs from the description', () => {
        mount(toolbar);
        const el = resolveAnchoredElement('button', {
            selector: 'button',
            tag: 'button',
            text: 'Save draft',
            attributes: { 'data-testid': 'save-draft' },
        });
        expect(el).toBe(byText('button', 'Save'));
    });

    it('returns null when nothing matches, so the note shows as broken', () => {
        mount(toolbar);
        expect(resolveAnchoredElement('button', { selector: 'button', tag: 'button', text: 'Refund' })).toBeNull();
    });
});
