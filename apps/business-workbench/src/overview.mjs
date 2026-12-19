import { workStateNames } from './work-structure-presentation.mjs';

export function overviewMode(search) {
  return new URLSearchParams(search).get('layout') === 'classic' ? 'classic' : 'focus';
}

export function overviewLink(href, mode) {
  const link = new URL(href);
  link.searchParams.set('layout', mode === 'classic' ? 'classic' : 'focus');
  return link;
}

// The public dataset declares lifecycle on the workline. A run status
// describes an answer, and neither tags nor timestamps establish progress.
export function workProgress(work) {
  const value = work?.state;
  return typeof value === 'string' && Object.hasOwn(workStateNames, value)
    ? workStateNames[value] : '—';
}

export function reviewCases(cases, diagnostics) {
  const result = new Set();
  for (const issue of diagnostics || []) {
    const match = /^\$\.cases\[(\d+)\](?:\.|$)/.exec(issue.path);
    const item = match && cases[Number(match[1])];
    if (item) result.add(item.id);
  }
  return result;
}
