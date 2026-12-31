import { Check, Clock, PencilLine, Undo2 } from 'lucide-react';

/** How a monthly report's state is shown, everywhere it is shown. */
const OUTCOME_STATUS = {
  draft: { label: 'outcome.draft', tone: 'neutral', icon: PencilLine },
  submitted: { label: 'outcome.submitted', tone: 'caution', icon: Clock },
  in_review: { label: 'outcome.submitted', tone: 'caution', icon: Clock },
  acknowledged: { label: 'outcome.approved', tone: 'good', icon: Check },
  returned: { label: 'outcome.returned', tone: 'alert', icon: Undo2 },
} as const;

export const outcomeStatus = (status: string) => OUTCOME_STATUS[status as keyof typeof OUTCOME_STATUS] ?? OUTCOME_STATUS.draft;

/** What the student writes beside the totals, with the translation key of each heading. */
export const REFLECTIONS = [
  ['achievements', 'outcome.achievements'],
  ['challenges', 'outcome.challenges'],
  ['nextMonthPriorities', 'outcome.nextMonth'],
] as const;
