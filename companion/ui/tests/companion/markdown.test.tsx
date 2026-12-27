import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '@/companion/markdown';

/** Bare URLs become links; the sentence's own punctuation stays outside them. */

const URL = 'https://example.com/a?b=1';

function render(text: string): { links: HTMLAnchorElement[]; text: string | null } {
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<>{renderMarkdown(text)}</>);
    return { links: [...host.querySelectorAll('a')], text: host.textContent };
}

describe('renderMarkdown links', () => {
    it('links a bare URL', () => {
        const { links } = render(`Mockup: ${URL}`);

        expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([[URL, URL]]);
    });

    it.each(['.', ',', ')', '?', '**'])('leaves a trailing %s out of the link', (punctuation) => {
        const { links, text } = render(`${URL}${punctuation}`);

        expect(links[0].getAttribute('href')).toBe(URL);
        expect(text).toBe(`${URL}${punctuation}`);
    });

    it.each(['', '.', ')'])('keeps parens the URL opened, before "%s"', (punctuation) => {
        const wikiUrl = 'https://en.wikipedia.org/wiki/Foo_(bar)';

        const { links, text } = render(`${wikiUrl}${punctuation}`);

        expect(links[0].getAttribute('href')).toBe(wikiUrl);
        expect(text).toBe(`${wikiUrl}${punctuation}`);
    });

    it('links a [text](url) once, under its text', () => {
        const { links, text } = render(`[Mockup](${URL})`);

        expect(links).toHaveLength(1);
        expect(text).toBe('Mockup');
    });

    it('links a [url](url) once', () => {
        const { links, text } = render(`[${URL}](${URL})`);

        expect(links).toHaveLength(1);
        expect(text).toBe(URL);
    });

    it.each(['https://', 'javascript:alert(1)', '[x](javascript:alert(1))', `\`${URL}\``])('does not link %s', (source) => {
        const { links } = render(source);

        expect(links).toHaveLength(0);
    });
});
