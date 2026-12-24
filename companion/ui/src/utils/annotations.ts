export function isHighlightable(element: HTMLElement) {
    const blockedElements = new Set([
        'svg', 'path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon',
        'script', 'style', 'link', 'meta', 'head', 'title', 'base', 'noscript',
        'iframe', 'object', 'embed', 'param', 'source', 'track', 'canvas', 'map',
        'area', 'audio', 'video', 'picture', 'portal', 'template', 'slot', 'img'
    ]);
    return !blockedElements.has(element.tagName.toLowerCase());
}
