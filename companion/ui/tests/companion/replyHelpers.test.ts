import { describe, expect, it } from 'vitest';
import { timeAgo } from '@/companion/helpers';
import { toNoteReply } from '@/companion/adapter';

/** How a reply reads under a note: who wrote it, and how long ago. */

const NOW = Date.parse('2026-01-10T12:00:00Z');
const minutesBefore = (m: number) => new Date(NOW - m * 60_000);

describe('timeAgo', () => {
    it('steps from minutes to hours to days at each boundary', () => {
        expect(timeAgo(minutesBefore(0.5), NOW)).toBe('just now');
        expect(timeAgo(minutesBefore(1), NOW)).toBe('1 min ago');
        expect(timeAgo(minutesBefore(59), NOW)).toBe('59 min ago');
        expect(timeAgo(minutesBefore(60), NOW)).toBe('1 h ago');
        expect(timeAgo(minutesBefore(24 * 60 - 1), NOW)).toBe('23 h ago');
        expect(timeAgo(minutesBefore(24 * 60), NOW)).toBe('1 d ago');
        // 7 days and older: the date itself.
        expect(timeAgo(minutesBefore(7 * 24 * 60), NOW)).toBe(minutesBefore(7 * 24 * 60).toLocaleDateString());
    });

    it('reads the ISO string the API sends', () => {
        expect(timeAgo('2026-01-10T09:00:00Z', NOW)).toBe('3 h ago');
    });
});

describe('toNoteReply', () => {
    const reply = { id: 'r1', text: 'Fixed.', created: '2026-01-10T09:00:00Z' };

    it('names you, the agent by its client, and a nameless agent "Agent"', () => {
        expect(toNoteReply({ ...reply, by: 'you', client: 'ignored' }).author).toBe('You');
        expect(toNoteReply({ ...reply, by: 'agent', client: 'Claude Code' }).author).toBe('Claude Code');
        expect(toNoteReply({ ...reply, by: 'agent' }).author).toBe('Agent');
        expect(toNoteReply({ ...reply, by: 'agent', client: '' }).author).toBe('Agent');
    });
});
