// The first growth of the city: it sweeps across the weeks, the oldest first.
// What stands on a day waits only for the tower of that day, never for the end of it all:
// both the sweep and every tower slow down, so the last second of it cannot be seen.

const LATE = 0.7; // how much later than the first week the last one starts
const STANDS = 0.9; // from here on nobody sees a tower grow: a thousandth of it is missing

const stage = (growth, week, weeks) => Math.min(1, Math.max(0, growth * (1 + LATE) - (week / weeks) * LATE));

/** How much of a tower of `week` stands, 0 to 1. */
export const risen = (growth, week, weeks) => 1 - (1 - stage(growth, week, weeks)) ** 3;

/** The last day whose tower stands; -Infinity while there is none. */
export function lastStanding(growth, weeks, days) {
  let week = weeks - 1;
  while (week >= 0 && stage(growth, week, weeks) < STANDS) week -= 1;
  return week < 0 ? -Infinity : week * days + days - 1;
}

/** One after another: whoever asks hears how many seconds to wait, so that `gap` lies between any two. */
export function createQueue(gap) {
  let next = -Infinity;
  return (now) => {
    const at = Math.max(now, next);
    next = at + gap;
    return at - now;
  };
}
