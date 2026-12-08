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

  const tzLabel =
    tzParts.find((part) => part.type === 'timeZoneName')?.value.trim() || 'WIB';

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
    <div className="live-clock-pill" aria-live="polite">
      <span className="live-clock-dot" />
      <span className="live-clock-time">{timeText}</span>
      <span className="live-clock-tz">{tzLabel}</span>
      <span className="live-clock-sep">•</span>
      <span className="live-clock-date">{dateText}</span>
    </div>
  );
}