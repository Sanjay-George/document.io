import { describe, expect, it } from 'vitest';
import { countDocumentationNotes } from '@/companion/adapter';

/**
 * The picker lists a site's documentations with how many of their notes are on
 * the page you're on. "On this page" uses the same matching as the panel itself.
 */
describe('countDocumentationNotes', () => {
    const HERE = 'http://localhost:8080/de/guidelines/index?tab=open';

    it('counts all notes, and those whose page matches this one', () => {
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
        // 3 notes in all; 2 match this page.
        expect(doc).toEqual({ id: 'd1', title: 'Guidelines', projectTitle: 'DVP', noteCount: 3, notesHere: 2 });
    });

    it('gives a documentation with no notes zero of each', () => {
        const [doc] = countDocumentationNotes([{ id: 'd2', title: 'Empty', notes: [] }], HERE);
        expect([doc.noteCount, doc.notesHere]).toEqual([0, 0]);
    });
});
