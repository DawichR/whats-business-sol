import { addDays, daysBetween, localDateTime } from '@wbs/core';
import { TIME_ZONE } from './format.ts';

/** Today's date (YYYY-MM-DD) in the business time zone. */
export const today = () => localDateTime(Date.now(), TIME_ZONE).date;

export { addDays, daysBetween };
