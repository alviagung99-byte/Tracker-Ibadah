import { useEffect, useMemo, useRef, useState } from "react";

interface PrayerTimesMap {
  Fajr: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

interface PrayerSlot {
  key: keyof PrayerTimesMap;
  label: string;
  timeStr: string;
  targetDate: Date;
}

const PRAYER_LABELS: Array<{ key: keyof PrayerTimesMap; label: string }> = [
  { key: "Fajr", label: "Subuh" },
  { key: "Dhuhr", label: "Dzuhur" },
  { key: "Asr", label: "Ashar" },
  { key: "Maghrib", label: "Maghrib" },
  { key: "Isha", label: "Isya" },
];

function parseTimeToToday(timeStr: string, baseDate: Date): Date {
  const clean = timeStr.split(" ")[0];
  const [hour, minute] = clean.split(":").map(Number);
  const d = new Date(baseDate);
  d.setHours(hour || 0, minute || 0, 0, 0);
  return d;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (hrs > 0) {
    return `${hrs} jam ${String(mins).padStart(2, "0")} mnt`;
  }
  return `${String(mins).padStart(2, "0")} mnt ${String(secs).padStart(2, "0")} dtk`;
}

export function PrayerReminderCard({
  city = "Bojongsoang",
  country = "Indonesia",
}: {
  city?: string;
  country?: string;
}) {
  const [timings, setTimings] = useState<PrayerTimesMap | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() => {
    return (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted" &&
      localStorage.getItem("prayer_notif_enabled") === "true"
    );
  });
  const [loading, setLoading] = useState<boolean>(true);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const todayKey = new Date().toISOString().slice(0, 10);
    const cacheKey = `prayer_timings_${city}_${todayKey}`;

    async function loadTimings() {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          if (active) {
            setTimings(JSON.parse(cached));
            setLoading(false);
          }
          return;
        }

        const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
          city
        )}&country=${encodeURIComponent(country)}&method=20`;
        const res = await fetch(url);
        const json = await res.json();
        const raw = json?.data?.timings;

        if (raw && active) {
          const parsed: PrayerTimesMap = {
            Fajr: raw.Fajr,
            Dhuhr: raw.Dhuhr,
            Asr: raw.Asr,
            Maghrib: raw.Maghrib,
            Isha: raw.Isha,
          };
          localStorage.setItem(cacheKey, JSON.stringify(parsed));
          setTimings(parsed);
        }
      } catch {
        // Biarkan tetap aman jika jaringan sedang tidak tersedia
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTimings();
    return () => {
      active = false;
    };
  }, [city, country]);

  const nextPrayer = useMemo<PrayerSlot | null>(() => {
    if (!timings) return null;

    const slots: PrayerSlot[] = PRAYER_LABELS.map((item) => ({
      key: item.key,
      label: item.label,
      timeStr: timings[item.key].split(" ")[0],
      targetDate: parseTimeToToday(timings[item.key], now),
    }));

    const upcoming = slots.find((s) => s.targetDate.getTime() > now.getTime());
    if (upcoming) return upcoming;

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return {
      key: "Fajr",
      label: "Subuh",
      timeStr: timings.Fajr.split(" ")[0],
      targetDate: parseTimeToToday(timings.Fajr, tomorrow),
    };
  }, [timings, now]);

  const diffMs = nextPrayer
    ? nextPrayer.targetDate.getTime() - now.getTime()
    : 0;
  const isFiveMinutesAlert =
    nextPrayer !== null && diffMs > 0 && diffMs <= 5 * 60 * 1000;

  useEffect(() => {
    if (!notifEnabled || !nextPrayer || !isFiveMinutesAlert) return;

    const alertId = `${nextPrayer.targetDate.toDateString()}_${nextPrayer.key}`;
    if (notifiedKeysRef.current.has(alertId)) return;

    notifiedKeysRef.current.add(alertId);

    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      new Notification(`5 Menit Lagi Waktu ${nextPrayer.label}`, {
        body: `Jadwal Sholat ${nextPrayer.label} pukul ${nextPrayer.timeStr} WIB (${city}). Yuk bersiap wudhu!`,
        icon: "/pwa-192x192.png",
      });
    }
  }, [notifEnabled, nextPrayer, isFiveMinutesAlert, city]);

  async function handleToggleNotification() {
    if (typeof Notification === "undefined") {
      alert("Browser ini belum mendukung notifikasi.");
      return;
    }

    if (notifEnabled) {
      setNotifEnabled(false);
      localStorage.setItem("prayer_notif_enabled", "false");
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setNotifEnabled(true);
      localStorage.setItem("prayer_notif_enabled", "true");
    } else {
      alert("Izin notifikasi ditolak di pengaturan browser.");
    }
  }

  return (
    <section
      className={`anim-tab-enter mx-auto mb-5 w-full max-w-2xl rounded-2xl border p-5 text-left transition-all duration-300 ${
        isFiveMinutesAlert
          ? "anim-urgent-glow border-amber-400 bg-gradient-to-br from-amber-50 via-yellow-50 to-amber-100/90"
          : "border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/50 to-emerald-100/60 shadow-lg shadow-emerald-950/10 hover:-translate-y-0.5"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`inline-block text-[11px] font-extrabold uppercase tracking-wider ${
                isFiveMinutesAlert ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {isFiveMinutesAlert
                ? "⏰ PENGINGAT 5 MENIT LAGI"
                : `🕌 Jadwal Sholat • ${city}`}
            </span>
          </div>

          <h3 className="text-lg font-extrabold leading-snug text-emerald-950">
            {loading || !nextPrayer
              ? "Memuat jadwal sholat..."
              : isFiveMinutesAlert
                ? `Waktu ${nextPrayer.label} 5 menit lagi (${nextPrayer.timeStr})`
                : `Menuju ${nextPrayer.label} (${nextPrayer.timeStr})`}
          </h3>

          {!loading && nextPrayer && (
            <p className="text-xs font-medium text-slate-600">
              Sisa waktu:{" "}
              <strong className="font-extrabold tabular-nums text-emerald-900">
                {formatCountdown(diffMs)}
              </strong>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleNotification}
          className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition duration-200 active:scale-95 ${
            notifEnabled
              ? "border border-emerald-700/30 bg-emerald-900 text-amber-200 shadow-sm hover:bg-emerald-800"
              : "border border-emerald-900/15 bg-white/90 text-emerald-950 hover:bg-emerald-50"
          }`}
        >
          {notifEnabled ? "🔔 Pengingat Aktif" : "🔕 Aktifkan Notif"}
        </button>
      </div>

      {timings && (
        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-dashed border-emerald-900/15 pt-4 sm:grid-cols-5">
          {PRAYER_LABELS.map((item) => {
            const isNext = nextPrayer?.key === item.key;
            return (
              <div
                key={item.key}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2.5 py-2.5 text-[11px] transition duration-200 ${
                  isNext
                    ? "anim-float-slow border-emerald-800 bg-gradient-to-b from-emerald-800 to-emerald-950 text-emerald-100 shadow-md shadow-emerald-950/20"
                    : "border-emerald-900/10 bg-white/85 text-slate-500 hover:border-emerald-500/40 hover:bg-white"
                }`}
              >
                <span className="font-semibold">{item.label}</span>
                <strong
                  className={`text-xs font-extrabold tabular-nums ${
                    isNext ? "text-amber-300" : "text-slate-900"
                  }`}
                >
                  {timings[item.key].split(" ")[0]}
                </strong>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}