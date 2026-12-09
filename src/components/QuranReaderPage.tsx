import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../lib/supabase";

interface SurahMeta {
  nomor: number;
  nama: string;
  namaLatin: string;
  jumlahAyat: number;
  tempatTurun: string;
  arti: string;
}

interface AyahDisplay {
  key: string;
  surahNumber: number;
  surahNameLatin: string;
  surahNameArabic: string;
  ayahNumberInSurah: number;
  arabic: string;
  latin?: string;
  translation?: string;
}

interface LastReadingBookmark {
  surahNumber: number;
  surahNameLatin: string;
  surahNameArabic: string;
  ayahNumber: number;
  totalAyat: number;
  updatedAt: string;
}

type ReadMode = "surah" | "juz";

const BOOKMARK_STORAGE_KEY = "quran_last_reading_v1";
const PROGRESS_ROW_ID = "default";

function loadBookmark(): LastReadingBookmark | null {
  try {
    const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastReadingBookmark;
    if (
      typeof parsed?.surahNumber === "number" &&
      typeof parsed?.ayahNumber === "number"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveBookmarkLocal(next: LastReadingBookmark | null) {
  try {
    if (next) {
      localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(BOOKMARK_STORAGE_KEY);
    }
  } catch {
    // Abaikan jika penyimpanan penuh atau dibatasi browser
  }
}

export function QuranReaderPage() {
  const [readMode, setReadMode] = useState<ReadMode>("surah");
  const [surahList, setSurahList] = useState<SurahMeta[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [selectedJuz, setSelectedJuz] = useState<number>(30);

  const [currentSurahMeta, setCurrentSurahMeta] = useState<{
    nomor: number;
    namaLatin: string;
    nama: string;
    jumlahAyat: number;
  } | null>(null);

  const [titleHeading, setTitleHeading] = useState<string>("Al-Fatihah");
  const [subHeading, setSubHeading] = useState<string>("Pembukaan • 7 Ayat");
  const [ayahs, setAyahs] = useState<AyahDisplay[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [arabicFontSize, setArabicFontSize] = useState<number>(30);
  const [showTranslation, setShowTranslation] = useState<boolean>(true);
  const [showLatin, setShowLatin] = useState<boolean>(false);

  const [bookmark, setBookmark] = useState<LastReadingBookmark | null>(() =>
    loadBookmark(),
  );
  const [syncState, setSyncState] = useState<
    "idle" | "syncing" | "synced" | "error"
  >("idle");
  const [pendingScrollAyah, setPendingScrollAyah] = useState<number | null>(
    null,
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);

  const ayahRefs = useRef<Record<number, HTMLElement | null>>({});

  useEffect(() => {
    let active = true;

    async function fetchRemoteBookmark() {
      setSyncState("syncing");
      const { data, error } = await supabase
        .from("quran_reading_progress")
        .select(
          "surah_number, surah_name_latin, surah_name_arabic, ayah_number, total_ayat, updated_at",
        )
        .eq("id", PROGRESS_ROW_ID)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setSyncState("error");
        return;
      }

      if (data) {
        const remoteBookmark: LastReadingBookmark = {
          surahNumber: data.surah_number,
          surahNameLatin: data.surah_name_latin,
          surahNameArabic: data.surah_name_arabic,
          ayahNumber: data.ayah_number,
          totalAyat: data.total_ayat,
          updatedAt: data.updated_at,
        };
        setBookmark(remoteBookmark);
        saveBookmarkLocal(remoteBookmark);
      }

      setSyncState("synced");
    }

    fetchRemoteBookmark();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const cacheKey = "equran_surat_list_v2";

    async function loadSurahs() {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          if (active) setSurahList(JSON.parse(cached));
          return;
        }

        const res = await fetch("https://equran.id/api/v2/surat");
        const json = await res.json();
        if (active && Array.isArray(json?.data)) {
          localStorage.setItem(cacheKey, JSON.stringify(json.data));
          setSurahList(json.data);
        }
      } catch {
        // Tetap tampilkan daftar bawaan jika koneksi terputus
      }
    }

    loadSurahs();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadContent() {
      setLoading(true);
      setErrorMsg(null);

      try {
        if (readMode === "surah") {
          const cacheKey = `quran_surah_v2_${selectedSurah}`;
          const cached = localStorage.getItem(cacheKey);
          let data = cached ? JSON.parse(cached) : null;

          if (!data) {
            const res = await fetch(
              `https://equran.id/api/v2/surat/${selectedSurah}`,
            );
            const json = await res.json();
            data = json?.data;
            if (data) {
              localStorage.setItem(cacheKey, JSON.stringify(data));
            }
          }

          if (!active || !data) return;

          const mapped: AyahDisplay[] = (data.ayat || []).map(
            (item: {
              nomorAyat: number;
              teksArab: string;
              teksLatin?: string;
              teksIndonesia?: string;
            }) => ({
              key: `${data.nomor}-${item.nomorAyat}`,
              surahNumber: data.nomor,
              surahNameLatin: data.namaLatin,
              surahNameArabic: data.nama,
              ayahNumberInSurah: item.nomorAyat,
              arabic: item.teksArab,
              latin: item.teksLatin,
              translation: item.teksIndonesia,
            }),
          );

          setCurrentSurahMeta({
            nomor: data.nomor,
            namaLatin: data.namaLatin,
            nama: data.nama,
            jumlahAyat: data.jumlahAyat,
          });
          setTitleHeading(`${data.nomor}. ${data.namaLatin} (${data.nama})`);
          setSubHeading(
            `${data.arti} • ${data.tempatTurun} • ${data.jumlahAyat} Ayat`,
          );
          setAyahs(mapped);
        } else {
          const cacheKey = `quran_juz_v1_${selectedJuz}`;
          const cached = localStorage.getItem(cacheKey);
          let juzData = cached ? JSON.parse(cached) : null;

          if (!juzData) {
            const [arRes, idRes] = await Promise.all([
              fetch(
                `https://api.alquran.cloud/v1/juz/${selectedJuz}/quran-uthmani`,
              ),
              fetch(
                `https://api.alquran.cloud/v1/juz/${selectedJuz}/id.indonesian`,
              ),
            ]);
            const arJson = await arRes.json();
            const idJson = await idRes.json();

            if (arJson?.data?.ayahs) {
              const idAyahs: Array<{ text: string }> =
                idJson?.data?.ayahs || [];
              juzData = arJson.data.ayahs.map(
                (
                  item: {
                    number: number;
                    numberInSurah: number;
                    text: string;
                    surah?: {
                      number?: number;
                      englishName?: string;
                      name?: string;
                    };
                  },
                  idx: number,
                ) => ({
                  key: `juz-${selectedJuz}-${item.number}`,
                  surahNumber: item.surah?.number || 1,
                  surahNameLatin: item.surah?.englishName || "",
                  surahNameArabic: item.surah?.name || "",
                  ayahNumberInSurah: item.numberInSurah,
                  arabic: item.text,
                  translation: idAyahs[idx]?.text || "",
                }),
              );
              localStorage.setItem(cacheKey, JSON.stringify(juzData));
            }
          }

          if (!active || !Array.isArray(juzData)) return;

          setCurrentSurahMeta(null);
          setTitleHeading(`Juz ${selectedJuz}`);
          setSubHeading(`${juzData.length} Ayat dalam Juz ${selectedJuz}`);
          setAyahs(juzData);
        }
      } catch {
        if (active) {
          setErrorMsg(
            "Ayat belum dapat dimuat. Silakan periksa sambungan internet lalu coba lagi.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadContent();
    return () => {
      active = false;
    };
  }, [readMode, selectedSurah, selectedJuz]);

  useEffect(() => {
    if (loading || pendingScrollAyah === null) return;

    const targetEl = ayahRefs.current[pendingScrollAyah];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      setPendingScrollAyah(null);
    }
  }, [loading, ayahs, pendingScrollAyah]);

  useEffect(() => {
    if (!statusBanner) return;
    const timer = window.setTimeout(() => setStatusBanner(null), 3000);
    return () => window.clearTimeout(timer);
  }, [statusBanner]);

  useEffect(() => {
    function handleScroll() {
      const docScroll =
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0;

      const rootEl = document.querySelector(".app-wrapper") as HTMLElement | null;
      const rootScroll = rootEl ? rootEl.scrollTop : 0;

      setShowScrollTop(Math.max(docScroll, rootScroll) > 180);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("scroll", handleScroll, {
      passive: true,
      capture: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

  function handleScrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.documentElement.scrollTo?.({ top: 0, behavior: "smooth" });
    document.body.scrollTo?.({ top: 0, behavior: "smooth" });

    const rootEl = document.querySelector(".app-wrapper") as HTMLElement | null;
    rootEl?.scrollTo?.({ top: 0, behavior: "smooth" });
  }

  async function persistBookmark(next: LastReadingBookmark | null) {
    setBookmark(next);
    saveBookmarkLocal(next);
    setSyncState("syncing");

    if (!next) {
      const { error } = await supabase
        .from("quran_reading_progress")
        .delete()
        .eq("id", PROGRESS_ROW_ID);

      setSyncState(error ? "error" : "synced");
      return;
    }

    const { error } = await supabase.from("quran_reading_progress").upsert(
      {
        id: PROGRESS_ROW_ID,
        surah_number: next.surahNumber,
        surah_name_latin: next.surahNameLatin,
        surah_name_arabic: next.surahNameArabic,
        ayah_number: next.ayahNumber,
        total_ayat: next.totalAyat,
        updated_at: next.updatedAt,
      },
      { onConflict: "id" },
    );

    setSyncState(error ? "error" : "synced");
  }

  function handleSelectAyahToStop(ayah: AyahDisplay) {
    if (readMode !== "surah" || !currentSurahMeta) {
      setStatusBanner(
        "Pilih menu 'Per Surah' terlebih dahulu, lalu ketuk ayat untuk menandai posisi berhenti.",
      );
      return;
    }

    const isSameBookmark =
      bookmark?.surahNumber === currentSurahMeta.nomor &&
      bookmark?.ayahNumber === ayah.ayahNumberInSurah;

    if (isSameBookmark) {
      void persistBookmark(null);
      setStatusBanner("Tanda berhenti membaca sudah dihapus.");
      return;
    }

    const nextBookmark: LastReadingBookmark = {
      surahNumber: currentSurahMeta.nomor,
      surahNameLatin: currentSurahMeta.namaLatin,
      surahNameArabic: currentSurahMeta.nama,
      ayahNumber: ayah.ayahNumberInSurah,
      totalAyat: currentSurahMeta.jumlahAyat,
      updatedAt: new Date().toISOString(),
    };

    void persistBookmark(nextBookmark);
    setStatusBanner(
      `Tersimpan: berhenti di ${nextBookmark.surahNameLatin} ayat ${nextBookmark.ayahNumber} dari ${nextBookmark.totalAyat} ayat.`,
    );
  }

  function handleContinueReading() {
    if (!bookmark) return;
    setReadMode("surah");
    setSelectedSurah(bookmark.surahNumber);
    setPendingScrollAyah(bookmark.ayahNumber);
  }

  const hasUnfinishedBookmark = useMemo(() => {
    if (!bookmark) return false;
    return bookmark.ayahNumber < bookmark.totalAyat;
  }, [bookmark]);

  const juzOptions = useMemo(
    () => Array.from({ length: 30 }, (_, i) => i + 1),
    [],
  );

  return (
    <section className="card">
      <div className="section-head">
        <div>
          <h2 className="score-date-title">Baca Al-Qur&apos;an</h2>
          <p className="score-sub">
            Ketuk ayat terakhir yang dibaca untuk menyimpan posisi berhenti.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500">
            {syncState === "syncing"
              ? "Sedang menyimpan..."
              : syncState === "error"
                ? "Tersimpan di perangkat saja"
                : "Tersimpan otomatis ✓"}
          </span>
          <button
            type="button"
            onClick={() => setReadMode("surah")}
            className={`quick-btn ${readMode === "surah" ? "is-accent" : ""}`}
          >
            Per Surah
          </button>
          <button
            type="button"
            onClick={() => setReadMode("juz")}
            className={`quick-btn ${readMode === "juz" ? "is-accent" : ""}`}
          >
            Per Juz
          </button>
        </div>
      </div>

      {bookmark && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/70 bg-gradient-to-r from-amber-50 via-yellow-50/80 to-emerald-50/70 px-4 py-3">
          <div className="space-y-0.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
              {hasUnfinishedBookmark
                ? "📌 Terakhir Dibaca (Belum Selesai)"
                : "✓ Terakhir Dibaca"}
            </div>
            <div className="text-sm font-bold text-emerald-950">
              {bookmark.surahNumber}. {bookmark.surahNameLatin} (
              {bookmark.surahNameArabic}) • Ayat {bookmark.ayahNumber} dari{" "}
              {bookmark.totalAyat}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleContinueReading}
              className="quick-btn is-accent"
            >
              Lanjut ke Ayat {bookmark.ayahNumber} →
            </button>
            <button
              type="button"
              onClick={() => {
                void persistBookmark(null);
                setStatusBanner("Tanda berhenti membaca sudah dihapus.");
              }}
              className="quick-btn"
            >
              Hapus Tanda
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div className="mt-2.5 rounded-xl border border-emerald-700/20 bg-emerald-900/90 px-3.5 py-2 text-xs font-semibold text-amber-200">
          {statusBanner}
        </div>
      )}

      <div className="toolbar-row mt-3">
        <label className="field-group">
          <span>Pilih Surah (1–114)</span>
          <select
            value={selectedSurah}
            onChange={(e) => {
              setSelectedSurah(Number(e.target.value));
              setReadMode("surah");
            }}
            className="select-control"
          >
            {surahList.length > 0 ? (
              surahList.map((s) => {
                const isBookmarkedSurah = bookmark?.surahNumber === s.nomor;
                return (
                  <option key={s.nomor} value={s.nomor}>
                    {s.nomor}. {s.namaLatin} ({s.nama})
                    {isBookmarkedSurah
                      ? ` • Berhenti di ayat ${bookmark.ayahNumber}`
                      : ""}
                  </option>
                );
              })
            ) : (
              Array.from({ length: 114 }, (_, idx) => idx + 1).map((num) => (
                <option key={num} value={num}>
                  Surah ke-{num}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="field-group">
          <span>Pilih Juz (1–30)</span>
          <select
            value={selectedJuz}
            onChange={(e) => {
              setSelectedJuz(Number(e.target.value));
              setReadMode("juz");
            }}
            className="select-control"
          >
            {juzOptions.map((juz) => (
              <option key={juz} value={juz}>
                Juz {juz}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/10 bg-emerald-50/40 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-emerald-950">
            <input
              type="checkbox"
              checked={showLatin}
              onChange={(e) => setShowLatin(e.target.checked)}
            />
            <span>Tulisan Latin</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-emerald-950">
            <input
              type="checkbox"
              checked={showTranslation}
              onChange={(e) => setShowTranslation(e.target.checked)}
            />
            <span>Arti Bahasa Indonesia</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-600">Huruf Arab:</span>
          <button
            type="button"
            onClick={() => setArabicFontSize((s) => Math.max(22, s - 2))}
            className="quick-btn"
          >
            Perkecil (A-)
          </button>
          <button
            type="button"
            onClick={() => setArabicFontSize((s) => Math.min(44, s + 2))}
            className="quick-btn"
          >
            Perbesar (A+)
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (readMode === "surah") {
              setSelectedSurah((n) => Math.max(1, n - 1));
            } else {
              setSelectedJuz((j) => Math.max(1, j - 1));
            }
          }}
          disabled={readMode === "surah" ? selectedSurah <= 1 : selectedJuz <= 1}
          className="quick-btn disabled:opacity-40"
        >
          ← Sebelumnya
        </button>

        <div className="text-center">
          <h3 className="text-base font-extrabold text-emerald-950">
            {titleHeading}
          </h3>
          <p className="text-xs text-slate-600">{subHeading}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (readMode === "surah") {
              setSelectedSurah((n) => Math.min(114, n + 1));
            } else {
              setSelectedJuz((j) => Math.min(30, j + 1));
            }
          }}
          disabled={
            readMode === "surah" ? selectedSurah >= 114 : selectedJuz >= 30
          }
          className="quick-btn disabled:opacity-40"
        >
          Berikutnya →
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {loading && (
          <p className="py-8 text-center text-sm font-medium text-slate-600">
            Sedang menyiapkan ayat Al-Qur&apos;an...
          </p>
        )}

        {!loading && errorMsg && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-700">
            {errorMsg}
          </p>
        )}

        {!loading &&
          !errorMsg &&
          ayahs.map((ayah) => {
            const isStoppedHere =
              readMode === "surah" &&
              bookmark?.surahNumber === ayah.surahNumber &&
              bookmark?.ayahNumber === ayah.ayahNumberInSurah;

            return (
              <article
                key={ayah.key}
                ref={(el) => {
                  if (readMode === "surah") {
                    ayahRefs.current[ayah.ayahNumberInSurah] = el;
                  }
                }}
                onClick={() => handleSelectAyahToStop(ayah)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelectAyahToStop(ayah);
                  }
                }}
                title="Ketuk untuk menandai berhenti membaca di ayat ini"
                className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${
                  isStoppedHere
                    ? "border-amber-500 bg-amber-50/90 ring-2 ring-amber-400/50"
                    : "border-emerald-900/10 bg-white/90 hover:border-emerald-500/40 hover:bg-emerald-50/30"
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold">
                      Ayat {ayah.ayahNumberInSurah}
                    </span>
                    {isStoppedHere && (
                      <span className="rounded-full bg-amber-400/35 px-2.5 py-0.5 font-extrabold text-amber-950">
                        📌 Berhenti di sini
                      </span>
                    )}
                  </div>

                  {readMode === "surah" ? (
                    <span className="text-[11px] font-medium text-slate-500">
                      {isStoppedHere
                        ? "Ketuk lagi untuk menghapus tanda"
                        : "Ketuk untuk tandai berhenti di sini"}
                    </span>
                  ) : (
                    ayah.surahNameLatin && (
                      <span className="font-semibold">
                        {ayah.surahNameLatin} ({ayah.surahNameArabic})
                      </span>
                    )
                  )}
                </div>

                <p
                  dir="rtl"
                  lang="ar"
                  style={{ fontSize: `${arabicFontSize}px`, lineHeight: 2.1 }}
                  className="text-right font-semibold text-emerald-950"
                >
                  {ayah.arabic}
                </p>

                {showLatin && ayah.latin && (
                  <p className="mt-2 text-xs italic text-emerald-800">
                    {ayah.latin}
                  </p>
                )}

                {showTranslation && ayah.translation && (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {ayah.translation}
                  </p>
                )}
              </article>
            );
          })}
      </div>

      {typeof document !== "undefined" &&
        createPortal(
          <button
            type="button"
            onClick={handleScrollToTop}
            aria-label="Kembali ke bagian atas"
            title="Ke bagian atas"
            style={{
              position: "fixed",
              right: "16px",
              bottom: "24px",
              zIndex: 9999,
              transform: showScrollTop ? "translateX(0)" : "translateX(96px)",
              opacity: showScrollTop ? 1 : 0,
              pointerEvents: showScrollTop ? "auto" : "none",
              transition: "transform 280ms ease, opacity 280ms ease",
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/80 bg-emerald-950 text-lg font-extrabold text-amber-300 shadow-lg hover:bg-emerald-900"
          >
            ↑
          </button>,
          document.body,
        )}
    </section>
  );
}