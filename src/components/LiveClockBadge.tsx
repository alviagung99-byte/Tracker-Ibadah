import { useEffect, useState } from 'react';

function formatClockParts(now: Date) {
  const timeText = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(now)
    .replace(/\./g, ':');

  const dateText = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);

  const tzParts = new Intl.DateTimeFormat('id-ID', {
    timeZoneName: 'short',
  }).formatToParts(now);

  const rawTz =
    tzParts.find((part) => part.type === 'timeZoneName')?.value.trim() || 'WIB';
  const tzLabel = rawTz === 'GMT+7' ? 'WIB' : rawTz;

  return { timeText, dateText, tzLabel };
}

export function LiveClockBadge() {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const { timeText, dateText, tzLabel } = formatClockParts(now);

  return (
    <div
      className="live-clock-pill inline-flex flex-wrap items-center gap-2.5 px-3.5 py-1.5"
      aria-live="polite"
    >
      <span className="live-clock-dot shrink-0" />
      <span className="live-clock-time font-bold tabular-nums">{timeText}</span>
      <span className="live-clock-tz rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold">
        {tzLabel}
      </span>
      <span className="live-clock-sep px-0.5 opacity-75" aria-hidden="true">
        •
      </span>
      <span className="live-clock-date font-medium">{dateText}</span>
    </div>
  );
}