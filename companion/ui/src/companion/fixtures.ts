import { Note, SiteDocumentation, TourStep } from '@/companion/types';

/**
 * Sample notes used by Storybook stories. Adapted from the design prototype's
 * seed data — the Halyard host is demo-only, but
 * these note bodies exercise every card state and Markdown feature.
 */
export const sampleNotes: Note[] = [
    {
        id: 'a1',
        n: 1,
        type: 'page',
        selector: 'main > header',
        url: 'halyard.app/deployments',
        title: 'Before you start',
        body:
            'Promoting to Production reaches real customers, so a couple of guardrails apply.\n\n' +
            'First, you need the **Deploy** role — ask an admin under Settings → Access if Promote looks greyed out.\n\n' +
            'Second, every promotion must reference an *approved* change ticket.',
    },
    {
        id: 'a2',
        n: 2,
        type: 'component',
        selector: '#build-4210',
        url: 'halyard.app/deployments',
        title: 'Find your build',
        body: 'Promote the build that passed CI on your feature branch — here `feat/onboarding`. Check the build ID matches.',
    },
    {
        id: 'a3',
        n: 3,
        type: 'component',
        selector: '#build-4210 .status',
        url: 'halyard.app/deployments',
        title: 'Check it is healthy',
        source: { file: '/repo/src/builds/BuildStatus.tsx', line: 42 },
        body: 'Wait until the status reads **Passed**. A build still *Building* cannot be promoted.\n\n- Green — healthy\n- Amber — in progress\n- Red — failed',
        replies: [
            { id: 'r1', by: 'agent', author: 'Claude Code', text: 'Amber also covers *Queued*; added it to the list.', created: '2026-01-04T10:00:00Z' },
        ],
        resolved: true,
    },
    {
        id: 'a4',
        n: 4,
        type: 'component',
        selector: '#build-4210 button.promote',
        url: 'halyard.app/deployments',
        title: 'Promote the build',
        body: 'Click **Promote** to open the target picker. This stages the promotion — it does not deploy yet.',
        replies: [
            { id: 'r2', by: 'agent', author: 'Claude Code', text: 'Which picker: the modal, or the inline one on the build row?', created: '2026-01-05T09:00:00Z' },
            { id: 'r3', by: 'you', author: 'You', text: 'The modal. The inline one is going away.', created: '2026-01-05T09:20:00Z' },
            { id: 'r4', by: 'agent', author: 'Claude Code', text: 'Removed the inline picker in `BuildRow.tsx`. Diff: https://git.halyard.app/console/pull/4210/files/9f8c2e71b04d5a6c3e2f', created: '2026-01-05T10:05:00Z' },
            { id: 'r5', by: 'you', author: 'You', text: 'Works. Can the modal remember the last target?', created: '2026-01-05T10:30:00Z' },
        ],
    },
    {
        id: 'a6',
        n: 6,
        type: 'component',
        selector: '.env-actions button.rollback',
        url: 'halyard.app/environments',
        title: 'Rolling back safely',
        body: 'If a release misbehaves, open the environment menu and choose **Roll back** to the last healthy build.',
        onPage: false,
    },
    {
        id: 'a7',
        n: 7,
        type: 'component',
        selector: '#legacy-deploy-toggle',
        url: 'halyard.app/deployments',
        title: 'Legacy deploy toggle',
        body: 'Enable the legacy pipeline before promoting.',
        broken: true,
    },
];

export const noteSetTitle = 'Promoting a build to Production';

/** Documentations on the demo site, for the picker and the title switcher. */
export const sampleDocumentations: SiteDocumentation[] = [
    { id: 'd1', title: noteSetTitle, projectTitle: 'Halyard', notesHere: 4 },
    { id: 'd2', title: 'Rolling back a release', projectTitle: 'Halyard', notesHere: 2 },
    { id: 'd3', title: 'Setting up a new service', projectTitle: 'Halyard', notesHere: 0 },
    { id: 'd4', title: 'Release checklist (UAT)', projectTitle: 'Halyard QA', notesHere: 0 },
];

/** Where a note's Previous and Next can lead. */
export const sampleSteps: Record<'here' | 'elsewhere' | 'anyPage', TourStep> = {
    here: { title: 'Find your build', place: 'On this page', leavesPage: false, onGo: () => {} },
    elsewhere: { title: 'Check it went live', place: 'Opens /environments/production', leavesPage: true, onGo: () => {} },
    anyPage: { title: 'Read the build log', place: 'A page like /builds/*', leavesPage: true, onGo: () => {} },
};
