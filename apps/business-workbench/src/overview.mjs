import { workStateNames } from './work-structure-presentation.mjs';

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

// Prefer an explicit action over a suggestion. The public answer format
// has no confirmed assignee field. Do not promote a contact to an owner.
export function highlights(item, answer, guide) {
  const times = new Map(item.evidence.map(row => [row.id, Date.parse(row.occurred_at)]));
  const supported = claim => claim?.text?.trim() && claim.evidence_ids?.length &&
    claim.evidence_ids.every(ref => times.has(ref));
  const date = claim => Math.max(...claim.evidence_ids.map(id => times.get(id) || -Infinity));
  const events = [...(answer?.developments || []), ...(answer?.decisions || [])]
    .filter(supported).sort((x,y) => date(y) - date(x));
  const steps = (answer?.next_steps || []).filter(supported);
  const action = steps.find(step => step.kind === 'source_task');
  const candidate = [guide?.follow_up, ...steps].find(supported);
  return {
    summary: supported(guide?.current) ? guide.current : events[0],
    event: events[0],
    at: events.length && Number.isFinite(date(events[0])) ? date(events[0]) : null,
    question: [guide?.confirm, ...(answer?.open_questions || [])].find(supported),
    step: action || candidate,
    suggested: !action && Boolean(candidate),
  };
}

export function sourceWeight(source, bucket) {
  if (bucket === 'candidate' || bucket === 'excluded') return 0;
  if (bucket === 'priority' && (source.manualOverride || source.evidenceRefs?.length)) return 2;
  return source.evidenceRefs?.length ? 1 : 0;
}

export function orderedSources(sources, important, bucket) {
  const score = row => important ? sourceWeight(row,bucket(row)) : 0;
  const time = row => Date.parse(row.lastActiveAt) || -Infinity;
  return [...sources].sort((x,y) => score(y) - score(x) || time(y) - time(x));
}
