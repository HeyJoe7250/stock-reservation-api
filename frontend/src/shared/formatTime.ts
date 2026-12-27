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
