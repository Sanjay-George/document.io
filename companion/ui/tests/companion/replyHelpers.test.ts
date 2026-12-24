import { describe, expect, it } from 'vitest';
import { formatTimeAgo } from '@/companion/helpers';
import { toNoteReply } from '@/companion/adapter';

/** How a reply reads under a note: who wrote it, and how long ago. */

const NOW = Date.parse('2026-01-10T12:00:00Z');
const DAY_IN_MINUTES = 24 * 60;
const getDateMinutesBefore = (m: number) => new Date(NOW - m * 60_000);

describe('formatTimeAgo', () => {
    it.each([
        [0.5, 'just now'],
        [1, '1 min ago'],
        [59, '59 min ago'],
        [60, '1 h ago'],
        [DAY_IN_MINUTES - 1, '23 h ago'],
        [DAY_IN_MINUTES, '1 d ago'],
    ])('reads %s minutes ago as "%s"', (minutes, expected) => {
        const date = getDateMinutesBefore(minutes);

        const text = formatTimeAgo(date, NOW);

        expect(text).toBe(expected);
    });

    it('shows the date itself from 7 days on', () => {
        const date = getDateMinutesBefore(7 * DAY_IN_MINUTES);

        const text = formatTimeAgo(date, NOW);

        expect(text).toBe(date.toLocaleDateString());
    });

    it('reads the ISO string the API sends', () => {
        const text = formatTimeAgo('2026-01-10T09:00:00Z', NOW);

        expect(text).toBe('3 h ago');
    });
});

describe('toNoteReply', () => {
    const reply = { id: 'r1', text: 'Fixed.', created: '2026-01-10T09:00:00Z' };

    it.each([
        ['you, whatever the client', { by: 'you', client: 'ignored' }, 'You'],
        ['the agent by its client', { by: 'agent', client: 'Claude Code' }, 'Claude Code'],
        ['an agent without a client "Agent"', { by: 'agent' }, 'Agent'],
        ['an agent with a blank client "Agent"', { by: 'agent', client: '' }, 'Agent'],
    ] as const)('names %s', (_, author, expected) => {
        const note = toNoteReply({ ...reply, ...author });

        expect(note.author).toBe(expected);
    });
});
