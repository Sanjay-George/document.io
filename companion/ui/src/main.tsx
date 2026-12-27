import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// TODO: Separate styles for shadow dom and root in App.css
import './App.css';

// Shadow DOM specific styles
import indexStyles from './index.css?inline';
import AppStyles from './App.css?inline';

import CompanionContainer from './companion/CompanionContainer.tsx'

// If in development mode, render the sample website for testing
if (import.meta.env.VITE_APP_ENV === 'development') {
  const { default: SampleSite } = await import('../samples/SampleSite.tsx');
  document.getElementById('document-io-root')?.insertAdjacentHTML(
    "beforebegin",
    `<div id="sample-site"></div>`
  );
  createRoot(document.getElementById('sample-site')!).render(
    <SampleSite />
  );
}

const mountPoint = document.getElementById('document-io-root');
const shadowRoot = mountPoint!.attachShadow({ mode: 'open' });

// A strict site CSP blocks <style> tags, but not adopted stylesheets.
shadowRoot.adoptedStyleSheets = [indexStyles, AppStyles].map((styles) => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  return sheet;
});

const rootContainer = document.createElement("div");
shadowRoot.appendChild(rootContainer);

// Prevent keyboard events from bubbling out of the shadow DOM to the host page. 
// This is necessary because the host page has global keyboard shortcuts that can steal focus 
// from the companion while typing in an input field.
for (const type of ['keydown', 'keyup', 'keypress'] as const) {
  rootContainer.addEventListener(type, (e) => e.stopPropagation());
}

createRoot(rootContainer).render(
  <StrictMode>
    <CompanionContainer />
  </StrictMode>
)
