import { useEffect, useRef } from 'react';

/** What's open, the latest last. */
const layers: symbol[] = [];

/** Call `onEscape` when Escape is pressed while `active`; only the latest opened layer hears it, not the page. */
export function useEscape(onEscape: () => void, active = true) {
    const latest = useRef(onEscape);
    useEffect(() => {
        latest.current = onEscape;
    });

    useEffect(() => {
        if (!active) return;
        const layer = Symbol();
        layers.push(layer);
        const onKeyDown = (e: KeyboardEvent) => {
            // An IME uses Escape to cancel what it's composing.
            if (e.key !== 'Escape' || e.isComposing || layers[layers.length - 1] !== layer) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            latest.current();
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            layers.splice(layers.indexOf(layer), 1);
        };
    }, [active]);
}
