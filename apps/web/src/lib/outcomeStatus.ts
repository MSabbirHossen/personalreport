/** How a monthly report's state is shown, everywhere it is shown. */
export const OUTCOME_STATUS = {
  draft: { label: 'outcome.draft', tone: 'neutral' },
  submitted: { label: 'outcome.submitted', tone: 'caution' },
  in_review: { label: 'outcome.submitted', tone: 'caution' },
  acknowledged: { label: 'outcome.approved', tone: 'good' },
  returned: { label: 'outcome.returned', tone: 'alert' },
} as const;

export const outcomeStatus = (status: string) => OUTCOME_STATUS[status as keyof typeof OUTCOME_STATUS] ?? OUTCOME_STATUS.draft;
