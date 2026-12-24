import { afterEach, describe, expect, it } from 'vitest';
import { findSureElement, resolveNoteElement } from '@/utils/anchor';
import { byText, mount, resetDom } from '../../support/dom';

/**
 * A note keeps two fingerprints: `anchor` as pinned and `anchorAsLastSeen` from
 * the last sure placement. Placing tries the last seen first; refreshing it only
 * ever happens from a sure placement, so a wrong element is never locked in.
 */

afterEach(resetDom);

const pinned = { selector: '#start', tag: 'button', id: 'start' };
const lastSeen = { selector: '#run', tag: 'button', id: 'run' };

describe('resolveNoteElement', () => {
    it('prefers the last-seen fingerprint', () => {
        mount(`<button id="start">Start</button><button id="run">Run</button>`);

        const el = resolveNoteElement('#start', pinned, lastSeen);

        expect(el?.id).toBe('run');
    });

    it('falls back to the pinned fingerprint when the last seen no longer resolves', () => {
        mount(`<button id="start">Start</button>`);

        const el = resolveNoteElement('#start', pinned, lastSeen);

        expect(el?.id).toBe('start');
    });
});

describe('findSureElement', () => {
    it('is sure when one element fits a harness description among same-tag siblings', () => {
        mount(`<button>Cancel</button><button>Place order</button>`);

        const el = findSureElement('button', { selector: 'button', tag: 'button', text: 'Place order' });

        expect(el).toBe(byText('button', 'Place order'));
    });

    it('is not sure when two elements fit (twin Edit links in a table)', () => {
        mount(`<a class="js-edit">Edit</a><a class="js-edit">Edit</a>`);

        const el = findSureElement('a.js-edit', { selector: 'a.js-edit', tag: 'a', text: 'Edit' });

        expect(el).toBeNull();
    });

    it('is not sure when the selector matches but the description no longer fits', () => {
        mount(`<button class="go">Run analysis</button>`);

        const el = findSureElement('button.go', { selector: 'button.go', tag: 'button', text: 'Start analysis' });

        expect(el).toBeNull();
    });

    it('is not sure when the only fit merely starts with the description', () => {
        mount(`<button>Save as draft</button>`);

        const el = findSureElement('button', { selector: 'button', tag: 'button', text: 'Save' });

        expect(el).toBeNull();
    });

    it('is not sure when the description has nothing to check against', () => {
        mount(`<button>Go</button>`);

        const el = findSureElement('button', { selector: 'button', tag: 'button' });

        expect(el).toBeNull();
    });

    it('is not sure without a description', () => {
        mount(`<button>Go</button>`);

        const el = findSureElement('button');

        expect(el).toBeNull();
    });
});
