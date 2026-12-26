import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clampPopoverSize, POPOVER_MIN_H, POPOVER_MIN_W } from '@/companion/helpers';

/** A dragged popover stays between its minimum size and the viewport less a 12px margin per side. */

const setViewport = (width: number, height: number) => {
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('innerHeight', height);
};

describe('clampPopoverSize', () => {
    beforeEach(() => setViewport(1000, 800));
    afterEach(() => vi.unstubAllGlobals());

    it('keeps a size that fits', () => {
        const size = clampPopoverSize({ width: 500, height: 400 });

        expect(size).toEqual({ width: 500, height: 400 });
    });

    it('stops at the minimum', () => {
        const size = clampPopoverSize({ width: -50, height: 0 });

        expect(size).toEqual({ width: POPOVER_MIN_W, height: POPOVER_MIN_H });
    });

    it('stops at the viewport', () => {
        const size = clampPopoverSize({ width: 5000, height: 5000 });

        expect(size).toEqual({ width: 1000 - 24, height: 800 - 24 });
    });

    it('fits a viewport smaller than the minimum', () => {
        setViewport(200, 100);

        const size = clampPopoverSize({ width: 500, height: 400 });

        expect(size).toEqual({ width: 200 - 24, height: 100 - 24 });
    });
});
