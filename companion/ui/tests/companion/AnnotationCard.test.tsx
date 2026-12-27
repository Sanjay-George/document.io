import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AnnotationCard from '@/companion/AnnotationCard';
import type { Note } from '@/companion/types';
import { resetDom } from '../support/dom';

/** "Go to page" needs a real address; a wildcard page has none. "Open on page" needs the note's element.
 *  Only the title row closes an open card, so a near miss on a button doesn't. */

afterEach(resetDom);

const offPage: Note = { id: 'n1', n: 1, title: 'Orders', body: 'Body', type: 'component', selector: '#n1', url: '/orders/12', onPage: false };

function renderCard(note: Note, { selected = true, onSelect = vi.fn(), onDelete = vi.fn() } = {}) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const noop = vi.fn();
    const setSelected = (isSelected: boolean) =>
        act(() =>
            root.render(
                <AnnotationCard note={note} selected={isSelected} onSelect={onSelect} onToggleReplies={noop} onOpenPopup={noop} onEdit={noop} onDelete={onDelete} onReanchor={noop} onReply={noop} onEditReply={noop} onDeleteReply={noop} onToggleResolved={noop} onOpen={noop} />,
            ),
        );
    setSelected(selected);
    return { host, setSelected };
}

describe('AnnotationCard "Go to page"', () => {
    it('is offered for a note on another page', () => {
        const { host } = renderCard(offPage);

        const button = host.querySelector('button[title="Go to page"]');

        expect(button).not.toBeNull();
    });

    it('is not offered when the page is a wildcard', () => {
        const { host } = renderCard({ ...offPage, url: '/orders/*' });

        const button = host.querySelector('button[title="Go to page"]');

        expect(button).toBeNull();
    });
});

describe('AnnotationCard "Open on page"', () => {
    it.each([
        ['on another page', offPage],
        ['whose element is gone', { ...offPage, onPage: true, broken: true }],
    ])('is not offered for a note %s', (_, note) => {
        const { host } = renderCard(note);

        const button = host.querySelector('button[title="Open on page"]');

        expect(button).toBeNull();
    });
});

describe('AnnotationCard open and close', () => {
    const click = (host: Element, text: string) => {
        const el = [...host.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent === text)!;
        act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    };

    it('opens a closed card from its body text', () => {
        const onSelect = vi.fn();
        const { host } = renderCard(offPage, { selected: false, onSelect });

        click(host, offPage.body);

        expect(onSelect).toHaveBeenCalledOnce();
    });

    it('stays open when its body is clicked', () => {
        const onSelect = vi.fn();
        const { host } = renderCard(offPage, { onSelect });

        click(host, offPage.body);

        expect(onSelect).not.toHaveBeenCalled();
    });

    it('closes from its title row', () => {
        const onSelect = vi.fn();
        const { host } = renderCard(offPage, { onSelect });

        click(host, offPage.title);

        expect(onSelect).toHaveBeenCalledOnce();
    });
});

describe('AnnotationCard Delete', () => {
    const findButton = (host: Element, label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === label);
    const click = (button: Element) => act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));

    it('asks before deleting', () => {
        const onDelete = vi.fn();
        const { host } = renderCard(offPage, { onDelete });

        click(findButton(host, 'Delete')!);

        expect(onDelete).not.toHaveBeenCalled();
        expect(host.textContent).toContain('Delete?');
    });

    it('deletes on Yes', () => {
        const onDelete = vi.fn();
        const { host } = renderCard(offPage, { onDelete });
        click(findButton(host, 'Delete')!);

        click(findButton(host, 'Yes')!);

        expect(onDelete).toHaveBeenCalledOnce();
    });

    it('keeps the note on No', () => {
        const onDelete = vi.fn();
        const { host } = renderCard(offPage, { onDelete });
        click(findButton(host, 'Delete')!);

        click(findButton(host, 'No')!);

        expect(onDelete).not.toHaveBeenCalled();
        expect(findButton(host, 'Delete')).toBeDefined();
    });

    it('drops the question when the card closes', () => {
        const { host, setSelected } = renderCard(offPage);
        click(findButton(host, 'Delete')!);
        setSelected(false);

        setSelected(true);

        expect(findButton(host, 'Delete')).toBeDefined();
    });
});
