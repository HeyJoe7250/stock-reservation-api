/** "10:42" today, "3 Dec at 10:42" on any other day. */
export function formatClock(moment: string | number) {
  const date = new Date(moment);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return isToday(date) ? time : `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} at ${time}`;
}

/** The same in a sentence: "at 10:42" or "on 3 Dec at 10:42". */
export function formatTime(moment: string | number) {
  return `${isToday(new Date(moment)) ? 'at' : 'on'} ${formatClock(moment)}`;
}

const isToday = (date: Date) => date.toDateString() === new Date().toDateString();

/** "26 Dec 2026" */
export const formatDay = (moment: string) =>
  new Date(moment).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** "10:42:07" */
export const formatExactTime = (moment: string) => new Date(moment).toLocaleTimeString('en-GB');

/** "40 s", "5 min", "2 h 13 min" or "1 d 4 h". */
export function formatDuration(milliseconds: number) {
  const seconds = Math.max(1, Math.floor(milliseconds / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h ${minutes % 60} min` : `${Math.floor(hours / 24)} d ${hours % 24} h`;
}
