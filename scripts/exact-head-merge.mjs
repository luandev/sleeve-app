// Dry-run exact-head merge gate. This module never merges, never grants write
// credentials, and never executes pull-request code.
export const REQUIRED_CHECKS = [
  'test (22)',
  'test (24)',
  'container',
  'diagrams-and-change-records'
];

function text(value) {
  return typeof value === 'string' && value.trim() ? value : '';
}

function currentReview(input) {
  if (input.untrusted === true || input.fork === true || input.sameRepository === false) return false;
  return (input.reviews || []).some(review =>
    review?.state === 'APPROVED' &&
    review.head === input.head &&
    review.base === input.base &&
    review.author !== input.actor
  );
}

function staleApproval(input) {
  return (input.reviews || []).some(review =>
    review?.state === 'APPROVED' &&
    (review.head !== input.head || review.base !== input.base)
  );
}

export function evaluateExactHeadMerge(input = {}) {
  const independentApproval = currentReview(input);
  const closed = (reason) => ({
    gate: 'closed',
    mergeAllowed: false,
    writeCredentials: false,
    executePrCode: false,
    independentApproval,
    reason
  });

  if (input.untrusted === true || input.fork === true || input.sameRepository === false) {
    return closed('untrusted-contribution');
  }
  if (input.writeCredentialsRequested === true || input.executePrCodeWithWrite === true) {
    return closed('write-credentials-denied');
  }
  if (input.draft === true) return closed('draft');
  if (input.hold === true) return closed('hold');
  if (input.mergeable !== true) return closed('not-mergeable');
  if (text(input.reviewedHead) && input.reviewedHead !== input.head) return closed('changed-head');
  if (text(input.reviewedBase) && input.reviewedBase !== input.base) return closed('stale-base');
  if (staleApproval(input)) return closed('stale-approval');
  if ((input.unresolvedFindings || 0) > 0) return closed('unresolved-finding');
  if (input.superseded === true) return closed('superseded-run');
  if (input.duplicateCompletion === true) return closed('duplicate-completion');
  if (input.uncertainMerge === true) return closed('uncertain-merge');
  if (input.actor === 'agent' && input.action === 'merge') return closed('agent-cannot-merge');

  const checks = input.checks || {};
  for (const check of REQUIRED_CHECKS) {
    if (!(check in checks)) return closed('required-check-missing');
    if (checks[check] === 'pending' || checks[check] === 'cancelled') return closed('required-check-pending');
    if (checks[check] !== 'success') {
      return closed(input.adminBypass ? 'bypass-rejected' : 'required-check-failed');
    }
  }

  const mergeAllowed = input.actor === 'solo-author' && input.action === 'merge';
  return {
    gate: mergeAllowed ? 'open' : 'closed',
    mergeAllowed,
    writeCredentials: false,
    executePrCode: false,
    independentApproval,
    reason: mergeAllowed ? 'exact-head-eligible' : 'merge-not-requested'
  };
}
