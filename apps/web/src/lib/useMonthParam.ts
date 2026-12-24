import { useSearchParams } from 'react-router-dom';
import { currentMonthKey, isMonthKey } from './dates.js';

/** The month in the address bar, so a page can be linked to, reloaded and reached with Back. */
export function useMonthParam(max = currentMonthKey()): [string, (month: string) => void] {
  const [params, setParams] = useSearchParams();
  const requested = params.get('month');
  const month = isMonthKey(requested) && requested <= max ? requested : currentMonthKey();
  return [month, (next) => setParams({ month: next })];
}
