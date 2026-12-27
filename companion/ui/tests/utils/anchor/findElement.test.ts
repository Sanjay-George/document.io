import { afterEach, describe, expect, it } from 'vitest';
import { findCandidates, findElement, pinElement, pinNearestParent, type AnchorMeta } from '@/utils/anchor';
import { byText, mount, resetDom } from '../../support/dom';

/**
 * A note shows only where exactly one element fits. Each case pins an element,
 * changes the page the way a real app would, and looks for the element again.
 */

afterEach(resetDom);

const EDIT = '<button>Edit</button>';
const EDIT_AND_DELETE = `${EDIT}<button>Delete</button>`;

const table = (...rows: string[][]) =>
    `<table>${rows.map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const card = (title: string, cssHash: string) =>
    `<div class="card"><h3>${title}</h3><button class="btn_${cssHash}">Export CSV</button></div>`;
const tab = (id: string) => `<div id="${id}"><button>Export</button></div>`;
const dialog = (label: string) => `<div role="dialog" aria-label="${label}"><button>Save</button></div>`;

const first = (selector: string) => document.querySelector<HTMLElement>(selector)!;
/** The button labelled `label` in the row or card that contains `text`. */
const buttonNear = (text: string, label: string) =>
    [...document.querySelectorAll<HTMLElement>('tr button, .card button')].find(
        (button) => button.textContent === label && button.closest('tr, .card')!.textContent!.includes(text),
    )!;

/** Pin what `pick` returns on the `before` page, then find it on the `after` page. */
function pinThenFind(before: string, pick: () => HTMLElement, after: string): HTMLElement | null {
    mount(before);
    const anchor = pinElement(pick());
    expect(anchor.match, 'the element should be pinnable').toBeTruthy();
    mount(after);
    return findElement(anchor.selector, anchor);
}

describe('findElement — finds the pinned element', () => {
    it('finds a button after a row is added above', () => {
        const found = pinThenFind(
            table(['Anna', EDIT], ['Max', EDIT]),
            () => buttonNear('Max', 'Edit'),
            table(['Anna', EDIT], ['Mia', EDIT], ['Max', EDIT]),
        );

        expect(found).toBe(buttonNear('Max', 'Edit'));
    });

    it('finds a button after the table is sorted, with row numbers', () => {
        const found = pinThenFind(
            table(['1', 'Anna', EDIT], ['2', 'Max', EDIT], ['3', 'Zoe', EDIT]),
            () => buttonNear('Max', 'Edit'),
            table(['1', 'Zoe', EDIT], ['2', 'Anna', EDIT], ['3', 'Max', EDIT]),
        );

        expect(found).toBe(buttonNear('Max', 'Edit'));
    });

    it('tells rows apart by number when nothing else does', () => {
        const found = pinThenFind(
            table(['Order 1042', EDIT], ['Order 1043', EDIT]),
            () => buttonNear('1042', 'Edit'),
            table(['Order 1044', EDIT], ['Order 1043', EDIT], ['Order 1042', EDIT]),
        );

        expect(found).toBe(buttonNear('1042', 'Edit'));
    });

    it('finds a button whose generated id moved to another button', () => {
        const found = pinThenFind(
            `<button id="pv_id_4">Delete</button>`,
            () => first('button'),
            `<button id="pv_id_4">Save</button><button id="pv_id_5">Delete</button>`,
        );

        expect(found).toBe(byText('button', 'Delete'));
    });

    it('finds a button in its tab after a tab is added before it', () => {
        const found = pinThenFind(
            tab('tab-sales') + tab('tab-costs'),
            () => first('#tab-costs button'),
            tab('tab-sales') + tab('tab-users') + tab('tab-costs'),
        );

        expect(found).toBe(first('#tab-costs button'));
    });

    it("finds a card's button after class names change", () => {
        const found = pinThenFind(
            card('Sales', 'x7f3a') + card('Costs', 'x7f3a'),
            () => buttonNear('Costs', 'Export CSV'),
            card('Sales', 'k2p9q') + card('Costs', 'k2p9q'),
        );

        expect(found).toBe(buttonNear('Costs', 'Export CSV'));
    });

    it('finds an icon-only button after another icon is added', () => {
        const found = pinThenFind(
            `<button><i class="print"></i></button><button><i class="share"></i></button>`,
            () => first('.share').parentElement!,
            `<button><i class="undo"></i></button><button><i class="print"></i></button><button><i class="share"></i></button>`,
        );

        expect(found).toBe(first('.share').parentElement);
    });

    it('finds an element whose number changed', () => {
        const found = pinThenFind(`<a>Code</a><a>Issues 5</a>`, () => byText('a', 'Issues 5'), `<a>Code</a><a>Issues 20</a>`);

        expect(found).toBe(byText('a', 'Issues 20'));
    });

    it('finds a box after its later content changed', () => {
        const found = pinThenFind(
            `<aside><h2>Top repositories</h2><p>New</p><p>alpha</p></aside>`,
            () => first('aside'),
            `<aside><h2>Top repositories</h2><p>New</p><p>beta</p><p>gamma</p></aside>`,
        );

        expect(found).toBe(first('aside'));
    });

    it('finds a box, not the heading row inside it with the same first words', () => {
        const roadmap = (done: string) =>
            `<div class="box"><div><h3>Roadmap</h3><button>Base</button></div><p>Done ${done}</p></div>`;

        const found = pinThenFind(roadmap('Mar 19'), () => first('.box'), roadmap('Mar 8, 9 days earlier'));

        expect(found).toBe(first('.box'));
    });

    it('finds an element by its real id after its text changed', () => {
        const found = pinThenFind(`<button id="btnSave">Save</button>`, () => first('#btnSave'), `<button id="btnSave">Speichern</button>`);

        expect(found).toBe(first('#btnSave'));
    });

    it('finds the only button left after the heading above it changed', () => {
        const found = pinThenFind(
            `<div><h3>Costs</h3><button>Export</button></div>`,
            () => first('button'),
            `<div><h3>Expenses</h3><button>Export</button></div>`,
        );

        expect(found).toBe(first('button'));
    });
});

describe('findElement — places nothing rather than the wrong element', () => {
    it('does not move to another row when its row is deleted', () => {
        const found = pinThenFind(
            table(['Anna', EDIT_AND_DELETE], ['Max', EDIT_AND_DELETE], ['Zoe', EDIT_AND_DELETE]),
            () => buttonNear('Max', 'Delete'),
            table(['Anna', EDIT_AND_DELETE], ['Zoe', EDIT_AND_DELETE]),
        );

        expect(found).toBeNull();
    });

    it('does not move to another row when a status column looks the same', () => {
        const found = pinThenFind(
            table(['Anna', 'Paused', EDIT], ['Max', 'Active', EDIT], ['Zoe', 'Active', EDIT]),
            () => buttonNear('Max', 'Edit'),
            table(['Anna', 'Paused', EDIT], ['Zoe', 'Active', EDIT]),
        );

        expect(found).toBeNull();
    });

    it('does not move to the card that is left', () => {
        const found = pinThenFind(
            card('Sales', 'x7f3a') + card('Costs', 'x7f3a'),
            () => buttonNear('Costs', 'Export CSV'),
            card('Sales', 'x7f3a'),
        );

        expect(found).toBeNull();
    });

    it('does not move to the same button in another labelled dialog', () => {
        const found = pinThenFind(dialog('Edit user'), () => first('button'), dialog('Edit plan'));

        expect(found).toBeNull();
    });

    it('does not move from page link 1 to 10', () => {
        const found = pinThenFind(`<a>1</a><a>2</a><a>3</a>`, () => byText('a', '1'), `<a>10</a><a>11</a><a>12</a>`);

        expect(found).toBeNull();
    });

    it('does not place a button whose label changed', () => {
        const found = pinThenFind(`<button>Start analysis</button>`, () => first('button'), `<button>Start analysis (beta)</button>`);

        expect(found).toBeNull();
    });
});

describe('pinElement — elements that cannot be found again', () => {
    it('cannot pin one of two identical menus', () => {
        const menu = `<nav><a>Orders</a></nav>`;
        mount(menu + menu);

        const anchor = pinElement(first('nav:last-of-type a'));

        expect(anchor.match).toBeNull();
        // The saved spot is unique, but it must not be trusted.
        expect(findElement(anchor.selector, anchor)).toBeNull();
        expect(pinNearestParent(first('nav:last-of-type a'))).toBeUndefined();
    });

    it('cannot pin an element its own tag name does not find', () => {
        // jsdom finds nothing for the lowercased `foreignobject`.
        mount(`<svg><foreignObject>Label</foreignObject></svg>`);
        const label = first('svg').firstElementChild as HTMLElement;

        const anchor = pinElement(label);

        expect(anchor.match).toBeNull();
    });

    it('offers the nearest parent that can be found', () => {
        mount(`<ul><li><b>Anna</b><i>new</i><i>new</i></li><li><b>Max</b><i>new</i><i>new</i></li></ul>`);
        const badge = first('li:last-of-type i');

        const parent = pinNearestParent(badge)!;

        expect(pinElement(badge).match).toBeNull();
        expect(findElement(parent.selector, parent)).toBe(first('li:last-of-type'));
    });
});

describe('findElement — notes without match data', () => {
    const describeButton = (text: string): AnchorMeta => ({ selector: 'button', tag: 'button', text });

    it('places a harness note by tag and text, not on the wrapper around it', () => {
        mount(`<div><div>Balance</div></div>`);

        const found = findElement('div', { selector: 'div', tag: 'div', text: 'Balance' });

        expect(found).toBe(first('div > div'));
    });

    it('places a harness note by test id even when its text differs', () => {
        const target = '[data-testid="save-draft"]';
        mount(`<button>Save draft</button><button data-testid="save-draft">Save</button>`);

        const found = findElement(target, { ...describeButton('Save draft'), selector: target });

        expect(found).toBe(first(target));
    });

    it('does not place a harness note when two elements fit', () => {
        mount(EDIT + EDIT);

        expect(findElement('button', describeButton('Edit'))).toBeNull();
    });

    it('places an old note at its saved spot only if the text matches', () => {
        const spot = 'button:nth-of-type(1)';
        mount(`<button>Print</button>`);

        expect(findElement(spot, describeButton('Print'))).toBe(first('button'));
        expect(findElement(spot, describeButton('Start analysis'))).toBeNull();
    });

    it('places an old note whose stored text was cut right after a space', () => {
        const storedText = `${'x'.repeat(119)} `; // 120 characters, the storage limit
        mount(`<p>${storedText}rest of the paragraph</p>`);

        const found = findElement('p', { selector: 'p', tag: 'p', text: storedText });

        expect(found).toBe(first('p'));
    });

    it('treats a malformed selector as no match instead of throwing', () => {
        mount(EDIT);

        expect(findElement('[unclosed')).toBeNull();
    });
});

describe('findCandidates — where a lost note may belong', () => {
    it('returns the elements with the same name', () => {
        mount(card('Sales', 'x7f3a') + card('Costs', 'x7f3a') + card('Users', 'x7f3a'));
        const anchor = pinElement(buttonNear('Costs', 'Export CSV'));
        buttonNear('Costs', 'Export CSV').closest('.card')!.remove();

        const candidates = findCandidates(anchor.selector, anchor);

        expect(candidates).toEqual([buttonNear('Sales', 'Export CSV'), buttonNear('Users', 'Export CSV')]);
    });

    it('returns the element at the saved spot when nothing has the same name', () => {
        mount(`<button>Start analysis</button>`);
        const anchor = pinElement(first('button'));
        first('button').textContent = 'Run analysis';

        expect(findCandidates(anchor.selector, anchor)).toEqual([first('button')]);
    });
});
