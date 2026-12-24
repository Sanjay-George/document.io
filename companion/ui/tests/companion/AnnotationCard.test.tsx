import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AnnotationCard from '@/companion/AnnotationCard';
import type { Note } from '@/companion/types';
import { resetDom } from '../support/dom';

/** "Go to page" needs a real address; a wildcard page has none. */

afterEach(resetDom);

const offPage: Note = { id: 'n1', n: 1, title: 'Orders', body: 'Body', type: 'component', selector: '#n1', url: '/orders/12', onPage: false };

function renderCard(note: Note) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const noop = vi.fn();
    act(() =>
        createRoot(host).render(
            <AnnotationCard note={note} selected onSelect={noop} onEdit={noop} onDelete={noop} onReanchor={noop} onReply={noop} onEditReply={noop} onDeleteReply={noop} onToggleResolved={noop} onOpen={noop} />,
        ),
    );
    return host;
}

describe('AnnotationCard "Go to page"', () => {
    it('is offered for a note on another page', () => {
        const host = renderCard(offPage);

        const button = host.querySelector('button[title="Go to page"]');

        expect(button).not.toBeNull();
    });

    it('is not offered when the page is a wildcard', () => {
        const host = renderCard({ ...offPage, url: '/orders/*' });

        const button = host.querySelector('button[title="Go to page"]');

        expect(button).toBeNull();
    });
});
