import { describe, expect, it } from 'vitest';
import { countDocumentationNotes, includeDocumentation } from '@/companion/adapter';

/**
 * The picker lists a site's documentations with how many of their notes are on
 * the page you're on. "On this page" uses the same matching as the panel itself.
 */
describe('countDocumentationNotes', () => {
    const HERE = 'http://localhost:8080/de/guidelines/index?tab=open';

    it('counts the notes whose page matches this one', () => {
        const [doc] = countDocumentationNotes(
            [{
                id: 'd1',
                title: 'Guidelines',
                projectTitle: 'DVP',
                notes: [
                    { url: '/de/guidelines/index' },                      // this page (query ignored)
                    { url: '/de/guidelines/7', urlPattern: '/de/guidelines/*' }, // pattern matches index too
                    { url: '/de/orders' },                                // another page
                ],
            }],
            HERE,
        );
        // 2 of the 3 notes match this page.
        expect(doc).toEqual({ id: 'd1', title: 'Guidelines', projectTitle: 'DVP', notesHere: 2 });
    });

    it('gives a documentation with no notes zero', () => {
        const [doc] = countDocumentationNotes([{ id: 'd2', title: 'Empty', notes: [] }], HERE);
        expect(doc.notesHere).toBe(0);
    });

    it.each([{ title: '' }, { title: '  ' }, { title: undefined }])('names a documentation titled $title "Untitled"', ({ title }) => {
        const [doc] = countDocumentationNotes([{ id: 'd3', title: title as string, notes: [] }], HERE);
        expect(doc.title).toBe('Untitled');
    });
});

describe('includeDocumentation', () => {
    const current = { id: 'd1', title: 'Notes', notesHere: 1 };
    const other = { id: 'd2', title: 'Orders', notesHere: 0 };

    it('uses the current documentation’s own count, keeping the list’s title', () => {
        const documentations = includeDocumentation([other, { id: 'd1', title: 'Guidelines', notesHere: 0 }], current);

        expect(documentations).toEqual([other, { id: 'd1', title: 'Guidelines', notesHere: 1 }]);
    });

    it('puts the current documentation first when the list left it out', () => {
        const documentations = includeDocumentation([other], current);

        expect(documentations).toEqual([current, other]);
    });

    it('leaves the list alone when none is open', () => {
        const documentations = includeDocumentation([other], null);

        expect(documentations).toEqual([other]);
    });
});
