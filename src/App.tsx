import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import {
  getQuoteByDate,
  IBADAH_SUBTITLES,
  RAWATIB_ITEMS,
  type WajibPrayerKey,
} from "./data/ibadahData";
import { HabitQuickActions } from "./components/HabitQuickActions";
import { MonthlyChartCard } from "./components/MonthlyChartCard";
import { LiveClockBadge } from "./components/LiveClockBadge";
import { IbadahDashboard } from "./components/IbadahDashboard";
import { PrayerReminderCard } from "./components/PrayerReminderCard";
import { PrayerRawatibChips } from "./components/PrayerRawatibChips";
import { QuranReaderPage } from "./components/QuranReaderPage";
import { QiblaCompassCard } from "./components/QiblaCompassCard";

type ActiveTab = "checklist" | "dashboard" | "rekap" | "quran" | "qibla";

interface IbadahLog {
  id?: string;
  log_date: string;
  subuh: boolean;
  dzuhur: boolean;
  ashar: boolean;
  maghrib: boolean;
  isya: boolean;
  qobla_subuh: boolean;
  tahajjud: boolean;
  hajat: boolean;
  dhuha: boolean;
  sudah_puasa: boolean;
  istighfar_100x: boolean;
  baca_quran: boolean;
  al_waqiah: boolean;
  al_mulk: boolean;
  ayat_kursi_3qul: boolean;
  rawatib: Record<string, boolean>;
  catatan: string | null;
  updated_at?: string;
}

type BooleanIbadahKey = keyof Omit<
  IbadahLog,
  "id" | "log_date" | "catatan" | "updated_at" | "rawatib"
>;

interface IbadahItemConfig {
  key: BooleanIbadahKey;
  label: string;
  category: "Wajib" | "Sunnah" | "Dzikir & Qur'an";
  weight: number;
}

const IBADAH_ITEMS: IbadahItemConfig[] = [
  { key: "subuh", label: "Subuh", category: "Wajib", weight: 2 },
  { key: "dzuhur", label: "Dzuhur", category: "Wajib", weight: 2 },
  { key: "ashar", label: "Ashar", category: "Wajib", weight: 2 },
  { key: "maghrib", label: "Maghrib", category: "Wajib", weight: 2 },
  { key: "isya", label: "Isya", category: "Wajib", weight: 2 },

  { key: "qobla_subuh", label: "Qobla Subuh", category: "Sunnah", weight: 1 },
  { key: "dhuha", label: "Sholat Dhuha", category: "Sunnah", weight: 1 },
  { key: "tahajjud", label: "Tahajjud", category: "Sunnah", weight: 1 },
  { key: "hajat", label: "Sholat Hajat", category: "Sunnah", weight: 1 },

  {
    key: "istighfar_100x",
    label: "Istighfar 100x",
    category: "Dzikir & Qur'an",
    weight: 1,
  },
  {
    key: "baca_quran",
    label: "Baca Al-Qur'an",
    category: "Dzikir & Qur'an",
    weight: 1,
  },
  {
    key: "al_waqiah",
    label: "Surat Al-Waqi'ah",
    category: "Dzikir & Qur'an",
    weight: 1,
  },
  {
    key: "al_mulk",
    label: "Surat Al-Mulk",
    category: "Dzikir & Qur'an",
    weight: 1,
  },
  {
    key: "ayat_kursi_3qul",
    label: "Ayat Kursi & 3 Qul",
    category: "Dzikir & Qur'an",
    weight: 1,
  },
];

const RAWATIB_WEIGHT = 1;
const WAJIB_PRAYER_KEYS: WajibPrayerKey[] = [
  "subuh",
  "dzuhur",
  "ashar",
  "maghrib",
  "isya",
];

const HARI_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const HARI_PANJANG = [
  "Ahad",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jum'at",
  "Sabtu",
];

function formatDateISO(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function getTodayISO(): string {
  const now = new Date();
  return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
}

function createEmptyLog(dateStr: string, defaultPuasa = false): IbadahLog {
  return {
    log_date: dateStr,
    subuh: false,
    dzuhur: false,
    ashar: false,
    maghrib: false,
    isya: false,
    qobla_subuh: false,
    tahajjud: false,
    hajat: false,
    dhuha: false,
    sudah_puasa: defaultPuasa,
    istighfar_100x: false,
    baca_quran: false,
    al_waqiah: false,
    al_mulk: false,
    ayat_kursi_3qul: false,
    rawatib: {},
    catatan: "",
  };
}

function normalizeLog(
  dateStr: string,
  row?: Partial<IbadahLog> | null,
): IbadahLog {
  const base = createEmptyLog(dateStr, false);
  const rawatibObj =
    row?.rawatib && typeof row.rawatib === "object"
      ? (row.rawatib as Record<string, boolean>)
      : {};

  return {
    ...base,
    ...row,
    log_date: dateStr,
    rawatib: rawatibObj,
  };
}

function calculateScore(log: IbadahLog): number {
  const rawatibMaxWeight = RAWATIB_ITEMS.length * RAWATIB_WEIGHT;
  const totalWeight =
    IBADAH_ITEMS.reduce((acc, item) => acc + item.weight, 0) +
    1 +
    rawatibMaxWeight;

  let earned = 0;

  for (const item of IBADAH_ITEMS) {
    if (log[item.key]) earned += item.weight;
  }
  if (log.sudah_puasa) earned += 1;

  for (const rawatibItem of RAWATIB_ITEMS) {
    if (log.rawatib?.[rawatibItem.id]) earned += RAWATIB_WEIGHT;
  }

  return totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
}

export default function App() {
  const todayStr = getTodayISO();
  const [selectedMonth, setSelectedMonth] = useState<string>(
    todayStr.slice(0, 7),
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [daudStartIndex, setDaudStartIndex] = useState<number>(1);
  const [periodId, setPeriodId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("checklist");

  const [logsMap, setLogsMap] = useState<Record<string, IbadahLog>>({});
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "syncing" | "synced" | "error"
  >("idle");
  const [loading, setLoading] = useState<boolean>(true);

  const [yearNum, monthNum] = useMemo(() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    return [
      y || new Date().getFullYear(),
      (m || new Date().getMonth() + 1) - 1,
    ];
  }, [selectedMonth]);

  const daysInMonth = useMemo(() => {
    return new Date(yearNum, monthNum + 1, 0).getDate();
  }, [yearNum, monthNum]);

  const monthDates = useMemo(() => {
    const arr: {
      iso: string;
      day: number;
      dayNameShort: string;
      dayNameLong: string;
    }[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(yearNum, monthNum, d);
      arr.push({
        iso: formatDateISO(yearNum, monthNum, d),
        day: d,
        dayNameShort: HARI_ID[dateObj.getDay()],
        dayNameLong: HARI_PANJANG[dateObj.getDay()],
      });
    }
    return arr;
  }, [yearNum, monthNum, daysInMonth]);

  useEffect(() => {
    if (!selectedDate.startsWith(selectedMonth)) {
      const nextDate =
        selectedMonth === todayStr.slice(0, 7)
          ? todayStr
          : `${selectedMonth}-01`;
      setSelectedDate(nextDate);
    }
  }, [selectedMonth, selectedDate, todayStr]);

  useEffect(() => {
    let isMounted = true;

    async function fetchMonthData() {
      setLoading(true);
      setSyncStatus("syncing");

      const startDate = `${selectedMonth}-01`;
      const endDate = formatDateISO(yearNum, monthNum, daysInMonth);

      const [
        { data: periodData, error: periodError },
        { data: logData, error: logError },
      ] = await Promise.all([
        supabase
          .from("ibadah_periods")
          .select("*")
          .eq("start_date", startDate)
          .maybeSingle(),
        supabase
          .from("ibadah_logs")
          .select("*")
          .gte("log_date", startDate)
          .lte("log_date", endDate),
      ]);

      if (!isMounted) return;

      if (periodError || logError) {
        setSyncStatus("error");
        setLoading(false);
        return;
      }

      if (periodData) {
        setPeriodId(periodData.id ?? null);
        if (typeof periodData.daud_start_index === "number") {
          setDaudStartIndex(periodData.daud_start_index);
        }
      } else {
        setPeriodId(null);
        setDaudStartIndex(1);
      }

      const mapped: Record<string, IbadahLog> = {};
      if (Array.isArray(logData)) {
        for (const row of logData) {
          mapped[row.log_date] = normalizeLog(row.log_date, row);
        }
      }

      setLogsMap(mapped);
      setSyncStatus("synced");
      setLoading(false);
    }

    fetchMonthData();

    return () => {
      isMounted = false;
    };
  }, [selectedMonth, yearNum, monthNum, daysInMonth]);

  const isPuasaDaudSchedule = useMemo(() => {
    const dayOfMonth = Number(selectedDate.split("-")[2] || 1);
    const diff = dayOfMonth - daudStartIndex;
    if (diff < 0) return false;
    return diff % 2 === 0;
  }, [selectedDate, daudStartIndex]);

  const currentLog = useMemo(() => {
    return (
      logsMap[selectedDate] ?? createEmptyLog(selectedDate, isPuasaDaudSchedule)
    );
  }, [logsMap, selectedDate, isPuasaDaudSchedule]);

  const currentScore = useMemo(() => calculateScore(currentLog), [currentLog]);
  const ringRadius = 31;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (currentScore / 100) * ringCircumference;

  const selectedDateMeta = useMemo(() => {
    return (
      monthDates.find((item) => item.iso === selectedDate) ?? {
        iso: selectedDate,
        day: Number(selectedDate.split("-")[2] || 1),
        dayNameShort: "Hr",
        dayNameLong: "Hari",
      }
    );
  }, [monthDates, selectedDate]);

  async function persistLog(updatedLog: IbadahLog) {
    setLogsMap((prev) => ({
      ...prev,
      [updatedLog.log_date]: updatedLog,
    }));
    setSyncStatus("syncing");

    const payload: Record<string, unknown> = {
      log_date: updatedLog.log_date,
      subuh: updatedLog.subuh,
      dzuhur: updatedLog.dzuhur,
      ashar: updatedLog.ashar,
      maghrib: updatedLog.maghrib,
      isya: updatedLog.isya,
      qobla_subuh: updatedLog.qobla_subuh,
      tahajjud: updatedLog.tahajjud,
      hajat: updatedLog.hajat,
      dhuha: updatedLog.dhuha,
      sudah_puasa: updatedLog.sudah_puasa,
      istighfar_100x: updatedLog.istighfar_100x,
      baca_quran: updatedLog.baca_quran,
      al_waqiah: updatedLog.al_waqiah,
      al_mulk: updatedLog.al_mulk,
      ayat_kursi_3qul: updatedLog.ayat_kursi_3qul,
      rawatib: updatedLog.rawatib ?? {},
      catatan: updatedLog.catatan ?? "",
      updated_at: new Date().toISOString(),
    };

    if (updatedLog.id) {
      payload.id = updatedLog.id;
    }

    const { data, error } = await supabase
      .from("ibadah_logs")
      .upsert(payload, { onConflict: "log_date" })
      .select()
      .maybeSingle();

    if (error) {
      setSyncStatus("error");
      return;
    }

    if (data) {
      setLogsMap((prev) => ({
        ...prev,
        [updatedLog.log_date]: normalizeLog(updatedLog.log_date, data),
      }));
    }

    setSyncStatus("synced");
  }

  function handleToggleItem(key: BooleanIbadahKey) {
    const nextValue = !currentLog[key];
    persistLog({
      ...currentLog,
      [key]: nextValue,
    });
  }

  function handleToggleRawatib(rawatibId: string) {
    const nextRawatib: Record<string, boolean> = {
      ...(currentLog.rawatib ?? {}),
      [rawatibId]: !Boolean(currentLog.rawatib?.[rawatibId]),
    };

    persistLog({
      ...currentLog,
      rawatib: nextRawatib,
    });
  }

  async function handleDaudStartChange(newStartDay: number) {
    setDaudStartIndex(newStartDay);
    setSyncStatus("syncing");

    const startDate = `${selectedMonth}-01`;

    if (periodId) {
      const { error } = await supabase
        .from("ibadah_periods")
        .update({ daud_start_index: newStartDay })
        .eq("id", periodId);

      setSyncStatus(error ? "error" : "synced");
      return;
    }

    const { data, error } = await supabase
      .from("ibadah_periods")
      .insert({
        start_date: startDate,
        daud_start_index: newStartDay,
      })
      .select()
      .maybeSingle();

    if (error) {
      setSyncStatus("error");
      return;
    }

    if (data?.id) {
      setPeriodId(data.id);
    }
    setSyncStatus("synced");
  }

  const monthlySummary = useMemo(() => {
    let totalScore = 0;
    let puasaCount = 0;
    let wajibCompleteDays = 0;
    let rawatibCheckedTotal = 0;

    for (const item of monthDates) {
      const log = logsMap[item.iso] ?? createEmptyLog(item.iso, false);
      totalScore += calculateScore(log);
      if (log.sudah_puasa) puasaCount += 1;
      const allWajib =
        log.subuh && log.dzuhur && log.ashar && log.maghrib && log.isya;
      if (allWajib) wajibCompleteDays += 1;
      rawatibCheckedTotal += RAWATIB_ITEMS.filter((r) =>
        Boolean(log.rawatib?.[r.id]),
      ).length;
    }

    const avgScore =
      monthDates.length > 0 ? Math.round(totalScore / monthDates.length) : 0;

    return {
      avgScore,
      puasaCount,
      wajibCompleteDays,
      rawatibCheckedTotal,
    };
  }, [monthDates, logsMap]);

  const categories: Array<IbadahItemConfig["category"]> = [
    "Wajib",
    "Sunnah",
    "Dzikir & Qur'an",
  ];

  const dailyQuote = useMemo(
    () => getQuoteByDate(selectedDate),
    [selectedDate],
  );

  function handleMarkAllWajib() {
    persistLog({
      ...currentLog,
      subuh: true,
      dzuhur: true,
      ashar: true,
      maghrib: true,
      isya: true,
    });
  }

  function handleResetDay() {
    persistLog({
      ...createEmptyLog(selectedDate, false),
      id: currentLog.id,
    });
  }

  const dashboardMetrics = useMemo(() => {
    const wajibItems = IBADAH_ITEMS.filter((i) => i.category === "Wajib");
    const sunnahItems = IBADAH_ITEMS.filter((i) => i.category === "Sunnah");
    const dzikirItems = IBADAH_ITEMS.filter(
      (i) => i.category === "Dzikir & Qur'an",
    );

    const wajibChecked = wajibItems.filter((i) =>
      Boolean(currentLog[i.key]),
    ).length;
    const rawatibChecked = RAWATIB_ITEMS.filter((r) =>
      Boolean(currentLog.rawatib?.[r.id]),
    ).length;

    const sunnahChecked =
      sunnahItems.filter((i) => Boolean(currentLog[i.key])).length +
      rawatibChecked;
    const sunnahTotal = sunnahItems.length + RAWATIB_ITEMS.length;

    const dzikirChecked = dzikirItems.filter((i) =>
      Boolean(currentLog[i.key]),
    ).length;

    const chartItems = monthDates.map((item) => {
      const rowLog = logsMap[item.iso] ?? createEmptyLog(item.iso, false);
      return {
        iso: item.iso,
        day: item.day,
        pct: calculateScore(rowLog),
        puasa: rowLog.sudah_puasa,
      };
    });

    let streakDays = 0;
    const selectedIndex = monthDates.findIndex((d) => d.iso === selectedDate);
    if (selectedIndex >= 0) {
      for (let idx = selectedIndex; idx >= 0; idx--) {
        const dayIso = monthDates[idx].iso;
        const rowLog = logsMap[dayIso] ?? createEmptyLog(dayIso, false);
        if (calculateScore(rowLog) >= 50) {
          streakDays += 1;
        } else {
          break;
        }
      }
    }

    return {
      wajibChecked,
      wajibTotal: wajibItems.length,
      sunnahChecked,
      sunnahTotal,
      dzikirChecked,
      dzikirTotal: dzikirItems.length,
      rawatibChecked,
      rawatibTotal: RAWATIB_ITEMS.length,
      rawatibMonthTotal: monthlySummary.rawatibCheckedTotal,
      streakDays,
      chartItems,
    };
  }, [
    currentLog,
    monthDates,
    logsMap,
    selectedDate,
    monthlySummary.rawatibCheckedTotal,
  ]);

  return (
    <div className="app-wrapper relative z-10">
      <div className="ambient-moon" aria-hidden="true" />
      <div className="app-container">
        <header className="hero-banner">
          <PrayerReminderCard city="Bojongsoang" country="Indonesia" />
          <LiveClockBadge />
          <p className="hero-bismillah">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيم</p>
          <h1 className="hero-title">Tracker Ibadah Harian</h1>
          <p className="hero-quote">
            &ldquo;{dailyQuote.translation}&rdquo; —{" "}
            <strong>{dailyQuote.source}</strong>
          </p>
        </header>

        <section className="card">
          <div className="toolbar-row">
            <label className="field-group">
              <span>Bulan</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="input-control"
              />
            </label>

            <label className="field-group">
              <span>Puasa mulai hari ke-</span>
              <select
                value={daudStartIndex}
                onChange={(e) => handleDaudStartChange(Number(e.target.value))}
                className="select-control"
              >
                {Array.from({ length: daysInMonth }, (_, idx) => idx + 1).map(
                  (dayNum) => (
                    <option key={dayNum} value={dayNum}>
                      Hari ke-{dayNum}
                    </option>
                  ),
                )}
              </select>
            </label>

            <div
              className={`sync-badge ${
                syncStatus === "error"
                  ? "is-error"
                  : syncStatus === "syncing"
                    ? "is-syncing"
                    : ""
              }`}
            >
              <span>
                {syncStatus === "error"
                  ? "Gagal Sinkron"
                  : syncStatus === "syncing"
                    ? "Menyimpan..."
                    : "Tersinkron ✓"}
              </span>
            </div>
          </div>
        </section>

        <div className="tab-grid">
          <button
            type="button"
            onClick={() => setActiveTab("checklist")}
            className={`tab-btn ${activeTab === "checklist" ? "is-active" : ""}`}
          >
            Checklist
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className={`tab-btn ${activeTab === "dashboard" ? "is-active" : ""}`}
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("rekap")}
            className={`tab-btn ${activeTab === "rekap" ? "is-active" : ""}`}
          >
            Rekap
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("quran")}
            className={`tab-btn ${activeTab === "quran" ? "is-active" : ""}`}
          >
            Al-Qur&apos;an
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("qibla")}
            className={`tab-btn ${activeTab === "qibla" ? "is-active" : ""}`}
          >
            Kiblat
          </button>
        </div>

        {activeTab === "checklist" && (
          <div className="anim-tab-enter flex flex-col gap-4">
            <section className="card">
              <div className="date-strip">
                {monthDates.map((item) => {
                  const rowLog =
                    logsMap[item.iso] ?? createEmptyLog(item.iso, false);
                  const pct = calculateScore(rowLog);
                  const isActive = item.iso === selectedDate;

                  return (
                    <button
                      key={item.iso}
                      type="button"
                      onClick={() => setSelectedDate(item.iso)}
                      className={`date-pill ${isActive ? "is-active" : ""}`}
                    >
                      <div className="date-pill-dayname">
                        {item.dayNameShort}
                      </div>
                      <div className="date-pill-num">{item.day}</div>
                      <div className="date-pill-pct">{pct}%</div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="card card-highlight">
              <div className="score-header">
                <div>
                  <HabitQuickActions
                    isTodaySelected={selectedDate === todayStr}
                    onJumpToday={() => {
                      setSelectedMonth(todayStr.slice(0, 7));
                      setSelectedDate(todayStr);
                    }}
                    onMarkAllWajib={handleMarkAllWajib}
                    onResetDay={handleResetDay}
                  />
                  <div className="score-title-row">
                    <h2 className="score-date-title">
                      {selectedDateMeta.dayNameLong}, {selectedDate}
                    </h2>
                    <span
                      className={`schedule-pill ${
                        isPuasaDaudSchedule ? "is-fasting" : "is-not-fasting"
                      }`}
                    >
                      Jadwal Puasa Daud:{" "}
                      {isPuasaDaudSchedule ? "Puasa" : "Buka / Tidak Puasa"}
                    </span>
                  </div>
                  <p className="score-sub">
                    {loading
                      ? "Memuat catatan ibadah..."
                      : "Centang ibadah harianmu, perubahan otomatis tersimpan."}
                  </p>
                </div>

                <div className="ring-wrap">
                  <svg className="ring-svg" viewBox="0 0 78 78">
                    <defs>
                      <linearGradient
                        id="scoreGradient"
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop offset="0%" stopColor="#10b981" />
                        <stop offset="100%" stopColor="#f59e0b" />
                      </linearGradient>
                    </defs>
                    <circle
                      className="ring-track"
                      cx="39"
                      cy="39"
                      r={ringRadius}
                    />
                    <circle
                      className="ring-fill"
                      cx="39"
                      cy="39"
                      r={ringRadius}
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <div className="ring-text">
                    <span className="ring-pct">{currentScore}%</span>
                    <span className="ring-cap">Skor</span>
                  </div>
                </div>
              </div>
            </section>

            {categories.map((category) => {
              const items = IBADAH_ITEMS.filter(
                (item) => item.category === category,
              );
              const checkedCount = items.filter(
                (item) => currentLog[item.key],
              ).length;

              return (
                <section key={category} className="card">
                  <div className="section-head">
                    <h3 className="section-title">
                      {category === "Wajib"
                        ? "Sholat Wajib 5 Waktu"
                        : category === "Sunnah"
                          ? "Sholat Sunnah"
                          : "Dzikir & Al-Qur'an"}
                    </h3>
                    <span className="section-counter">
                      {checkedCount}/{items.length}
                    </span>
                  </div>

                  <div className="checklist-stack">
                    {items.map((item) => {
                      const isChecked = Boolean(currentLog[item.key]);
                      const isWajibPrayer =
                        category === "Wajib" &&
                        WAJIB_PRAYER_KEYS.includes(item.key as WajibPrayerKey);

                      return (
                        <div
                          key={item.key}
                          className={`check-row ${isChecked ? "is-checked" : ""}`}
                        >
                          <div className="w-full">
                            <label className="flex cursor-pointer items-center justify-between gap-3">
                              <div>
                                <div className="check-label-main">
                                  {item.label}
                                </div>
                                {IBADAH_SUBTITLES[item.key] && (
                                  <div className="check-label-sub">
                                    {IBADAH_SUBTITLES[item.key]}
                                  </div>
                                )}
                              </div>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleItem(item.key)}
                                className="check-input"
                              />
                            </label>

                            {isWajibPrayer && (
                              <PrayerRawatibChips
                                prayer={item.key as WajibPrayerKey}
                                checkedMap={currentLog.rawatib ?? {}}
                                onToggle={handleToggleRawatib}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {activeTab === "dashboard" && (
          <div className="anim-tab-enter">
            <IbadahDashboard
              selectedMonth={selectedMonth}
              selectedDate={selectedDate}
              currentScore={currentScore}
              streakDays={dashboardMetrics.streakDays}
              puasaCount={monthlySummary.puasaCount}
              wajibChecked={dashboardMetrics.wajibChecked}
              wajibTotal={dashboardMetrics.wajibTotal}
              sunnahChecked={dashboardMetrics.sunnahChecked}
              sunnahTotal={dashboardMetrics.sunnahTotal}
              dzikirChecked={dashboardMetrics.dzikirChecked}
              dzikirTotal={dashboardMetrics.dzikirTotal}
              rawatibChecked={dashboardMetrics.rawatibChecked}
              rawatibTotal={dashboardMetrics.rawatibTotal}
              rawatibMonthTotal={dashboardMetrics.rawatibMonthTotal}
              chartItems={dashboardMetrics.chartItems}
              onSelectDate={(iso) => {
                setSelectedDate(iso);
                setActiveTab("checklist");
              }}
              onGoToRekap={() => setActiveTab("rekap")}
            />
          </div>
        )}

        {activeTab === "rekap" && (
          <div className="anim-tab-enter">
            <section className="card">
              <div className="section-head">
                <div>
                  <h2 className="score-date-title">
                    Rekap Bulanan ({selectedMonth})
                  </h2>
                  <p className="score-sub">
                    Ringkasan konsistensi ibadah sepanjang bulan yang dipilih.
                  </p>
                </div>
              </div>

              <MonthlyChartCard
                selectedDate={selectedDate}
                onSelectDate={(iso) => {
                  setSelectedDate(iso);
                  setActiveTab("checklist");
                }}
                items={monthDates.map((item) => {
                  const rowLog =
                    logsMap[item.iso] ?? createEmptyLog(item.iso, false);
                  return {
                    iso: item.iso,
                    day: item.day,
                    pct: calculateScore(rowLog),
                    puasa: rowLog.sudah_puasa,
                  };
                })}
              />

              <div className="summary-grid">
                <div className="summary-tile">
                  <div className="summary-tile-label">Rata-rata Skor</div>
                  <div className="summary-tile-val">
                    {monthlySummary.avgScore}%
                  </div>
                </div>
                <div className="summary-tile">
                  <div className="summary-tile-label">Total Puasa Tercatat</div>
                  <div className="summary-tile-val">
                    {monthlySummary.puasaCount} hari
                  </div>
                </div>
                <div className="summary-tile">
                  <div className="summary-tile-label">Sholat Wajib Lengkap</div>
                  <div className="summary-tile-val">
                    {monthlySummary.wajibCompleteDays} hari
                  </div>
                </div>
                <div className="summary-tile">
                  <div className="summary-tile-label">Rawatib Tercatat</div>
                  <div className="summary-tile-val">
                    {monthlySummary.rawatibCheckedTotal}x
                  </div>
                </div>
              </div>

              <div className="rekap-list">
                {monthDates.map((item) => {
                  const rowLog =
                    logsMap[item.iso] ?? createEmptyLog(item.iso, false);
                  const pct = calculateScore(rowLog);
                  const rawatibCount = RAWATIB_ITEMS.filter((r) =>
                    Boolean(rowLog.rawatib?.[r.id]),
                  ).length;

                  return (
                    <button
                      key={item.iso}
                      type="button"
                      onClick={() => {
                        setSelectedDate(item.iso);
                        setActiveTab("checklist");
                      }}
                      className="rekap-row"
                    >
                      <div>
                        <div className="check-label-main">
                          {item.dayNameLong}, {item.iso}
                        </div>
                        <div className="check-label-sub">
                          {rowLog.sudah_puasa ? "Puasa ✓" : "Tidak puasa"} •{" "}
                          {
                            [
                              rowLog.subuh,
                              rowLog.dzuhur,
                              rowLog.ashar,
                              rowLog.maghrib,
                              rowLog.isya,
                            ].filter(Boolean).length
                          }
                          /5 Sholat Wajib • {rawatibCount}/
                          {RAWATIB_ITEMS.length} Rawatib
                        </div>
                      </div>
                      <div className="rekap-right">
                        <div className="rekap-mini-track">
                          <div
                            className="rekap-mini-fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="rekap-pct">{pct}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === "quran" && (
          <div className="anim-tab-enter">
            <QuranReaderPage />
          </div>
        )}

        {activeTab === "qibla" && (
          <div className="anim-tab-enter">
            <QiblaCompassCard />
          </div>
        )}
      </div>
    </div>
  );
}