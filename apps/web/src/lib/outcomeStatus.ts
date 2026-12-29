import { Check, Clock, PencilLine, Undo2 } from 'lucide-react';

/** How a monthly report's state is shown, everywhere it is shown. */
export const OUTCOME_STATUS = {
  draft: { label: 'outcome.draft', tone: 'neutral', icon: PencilLine },
  submitted: { label: 'outcome.submitted', tone: 'caution', icon: Clock },
  in_review: { label: 'outcome.submitted', tone: 'caution', icon: Clock },
  acknowledged: { label: 'outcome.approved', tone: 'good', icon: Check },
  returned: { label: 'outcome.returned', tone: 'alert', icon: Undo2 },
} as const;

export const outcomeStatus = (status: string) => OUTCOME_STATUS[status as keyof typeof OUTCOME_STATUS] ?? OUTCOME_STATUS.draft;
