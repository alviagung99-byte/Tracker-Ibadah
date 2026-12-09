import { useCallback, useEffect, useMemo, useState } from "react";

interface Coordinates {
  lat: number;
  lng: number;
  label: string;
}

const KAABAH_LAT = 21.422487;
const KAABAH_LNG = 39.826206;
const DEFAULT_COORDS: Coordinates = {
  lat: -6.9733,
  lng: 107.6305,
  label: "Bojongsoang, Bandung (Default)",
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function calculateQiblaBearing(lat: number, lng: number): number {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABAH_LAT);
  const deltaLambda = toRad(KAABAH_LNG - lng);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
  return Math.round(bearing * 10) / 10;
}

export function calculateDistanceToKaabahKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = toRad(KAABAH_LAT - lat);
  const dLng = toRad(KAABAH_LNG - lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat)) *
      Math.cos(toRad(KAABAH_LAT)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function getCardinalDirection(deg: number): string {
  const dirs = [
    "Utara",
    "Timur Laut",
    "Timur",
    "Tenggara",
    "Selatan",
    "Barat Daya",
    "Barat",
    "Barat Laut",
  ];
  const index = Math.round(((deg % 360) / 45)) % 8;
  return dirs[index];
}

export function QiblaCompassCard() {
  const [coords, setCoords] = useState<Coordinates>(DEFAULT_COORDS);
  const [sensorHeading, setSensorHeading] = useState<number | null>(null);
  const [manualHeading, setManualHeading] = useState<number | null>(null);
  const [sensorStatus, setSensorStatus] = useState<string>(
    "Menunggu sensor kompas perangkat...",
  );
  const [locStatus, setLocStatus] = useState<string>(
    "Menggunakan lokasi default. Klik 'Deteksi Lokasi' untuk akurasi GPS.",
  );
  const [loadingLoc, setLoadingLoc] = useState<boolean>(false);

  const qiblaBearing = useMemo(
    () => calculateQiblaBearing(coords.lat, coords.lng),
    [coords.lat, coords.lng],
  );

  const distanceKm = useMemo(
    () => calculateDistanceToKaabahKm(coords.lat, coords.lng),
    [coords.lat, coords.lng],
  );

  const cardinalLabel = useMemo(
    () => getCardinalDirection(qiblaBearing),
    [qiblaBearing],
  );

  const activeHeading = manualHeading !== null ? manualHeading : sensorHeading;

  // Sudut putar piringan kompas agar tanda U/T/S/B mengikuti arah hadap perangkat
  const dialRotation = useMemo(() => {
    if (activeHeading === null) return 0;
    return (-activeHeading + 360) % 360;
  }, [activeHeading]);

  // Sudut jarum/penunjuk Ka'bah relatif terhadap layar/perangkat
  const kaabahPointerRotation = useMemo(() => {
    if (activeHeading === null) return qiblaBearing;
    return (qiblaBearing - activeHeading + 360) % 360;
  }, [qiblaBearing, activeHeading]);

  const isAlignedWithKaabah = useMemo(() => {
    const diff = Math.abs(
      ((kaabahPointerRotation + 180) % 360) - 180,
    );
    return diff <= 8;
  }, [kaabahPointerRotation]);

  const requestUserLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocStatus("Browser tidak mendukung geolokasi; memakai lokasi default.");
      return;
    }

    setLoadingLoc(true);
    setLocStatus("Mendeteksi koordinat GPS...");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: `GPS (${pos.coords.latitude.toFixed(4)}°, ${pos.coords.longitude.toFixed(4)}°)`,
        });
        setLocStatus("Koordinat berhasil diperbarui dari GPS perangkat.");
        setLoadingLoc(false);
      },
      () => {
        setLocStatus(
          "Izin lokasi ditolak/tidak tersedia; tetap memakai lokasi referensi.",
        );
        setLoadingLoc(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    requestUserLocation();
  }, [requestUserLocation]);

  const attachOrientationListener = useCallback(() => {
    function handleOrientation(event: DeviceOrientationEvent) {
      const webkitHeading = (
        event as DeviceOrientationEvent & { webkitCompassHeading?: number }
      ).webkitCompassHeading;

      if (typeof webkitHeading === "number" && !Number.isNaN(webkitHeading)) {
        setSensorHeading(webkitHeading);
        setSensorStatus("Sensor kompas aktif (iOS/WebKit)");
        return;
      }

      if (typeof event.alpha === "number" && !Number.isNaN(event.alpha)) {
        const compass = (360 - event.alpha) % 360;
        setSensorHeading(compass);
        setSensorStatus(
          event.absolute
            ? "Sensor kompas absolut aktif"
            : "Sensor orientasi perangkat aktif",
        );
      }
    }

    window.addEventListener("deviceorientation", handleOrientation, true);
    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
    };
  }, []);

  useEffect(() => {
    const cleanup = attachOrientationListener();
    return cleanup;
  }, [attachOrientationListener]);

  async function handleEnableCompassPermission() {
    const DeviceOrientationWithPerm = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };

    if (typeof DeviceOrientationWithPerm.requestPermission === "function") {
      try {
        const res = await DeviceOrientationWithPerm.requestPermission();
        if (res === "granted") {
          setManualHeading(null);
          setSensorStatus("Izin kompas diberikan. Putar perangkat perlahan.");
          attachOrientationListener();
        } else {
          setSensorStatus("Izin sensor kompas ditolak.");
        }
      } catch {
        setSensorStatus("Tidak dapat meminta izin sensor kompas.");
      }
    } else {
      setManualHeading(null);
      setSensorStatus(
        "Mencoba membaca sensor kompas (bila di laptop, gunakan slider simulasi di bawah).",
      );
    }
  }

  const ticks = useMemo(
    () => Array.from({ length: 24 }, (_, i) => i * 15),
    [],
  );

  return (
    <section className="card">
      <style>{`
        @keyframes qiblaPulseRing {
          0% {
            transform: scale(0.75);
            opacity: 0.75;
          }
          100% {
            transform: scale(1.22);
            opacity: 0;
          }
        }
        @keyframes kaabahFloat {
          0%, 100% {
            transform: translateY(0px) scale(1);
          }
          50% {
            transform: translateY(-3px) scale(1.06);
          }
        }
        .qibla-radar-ring {
          animation: qiblaPulseRing 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .kaabah-beacon {
          animation: kaabahFloat 2.2s ease-in-out infinite;
        }
      `}</style>

      <div className="section-head">
        <div>
          <h2 className="score-date-title">Arah Kiblat</h2>
          <p className="score-sub">
            Kompas digital &amp; animasi arah menuju Ka&apos;bah di Makkah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleEnableCompassPermission}
            className="quick-btn"
          >
            🧭 Aktifkan Kompas
          </button>
          <button
            type="button"
            onClick={requestUserLocation}
            disabled={loadingLoc}
            className="quick-btn is-accent disabled:opacity-50"
          >
            {loadingLoc ? "Mencari..." : "📍 Deteksi Lokasi"}
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-2 md:items-center">
        {/* Kompas & Animasi Arah ke Ka'bah */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-900/10 bg-gradient-to-b from-emerald-50/80 via-white to-amber-50/40 p-6">
          <div className="relative flex h-64 w-64 items-center justify-center">
            {/* Gelombang animasi menuju arah kiblat */}
            <div
              style={{ transform: `rotate(${kaabahPointerRotation}deg)` }}
              className="pointer-events-none absolute inset-0 flex items-start justify-center transition-transform duration-300"
            >
              <div className="qibla-radar-ring mt-2 h-12 w-12 rounded-full border-2 border-amber-400/80 bg-amber-300/15" />
            </div>

            {/* Piringan Kompas */}
            <div
              style={{ transform: `rotate(${dialRotation}deg)` }}
              className={`relative flex h-56 w-56 items-center justify-center rounded-full border-2 bg-white shadow-inner transition-transform duration-300 ${
                isAlignedWithKaabah
                  ? "border-amber-500 ring-4 ring-amber-400/35"
                  : "border-emerald-800/20"
              }`}
            >
              {/* Garis derajat */}
              {ticks.map((deg) => {
                const isMajor = deg % 90 === 0;
                return (
                  <div
                    key={deg}
                    style={{ transform: `rotate(${deg}deg)` }}
                    className="pointer-events-none absolute inset-0 flex justify-center"
                  >
                    <span
                      className={`mt-1 block ${
                        isMajor
                          ? "h-3 w-0.5 bg-emerald-900/60"
                          : "h-1.5 w-px bg-slate-300"
                      }`}
                    />
                  </div>
                );
              })}

              <span className="absolute top-3.5 text-xs font-extrabold text-emerald-900">
                U
              </span>
              <span className="absolute right-4 text-xs font-bold text-slate-500">
                T
              </span>
              <span className="absolute bottom-3.5 text-xs font-bold text-slate-500">
                S
              </span>
              <span className="absolute left-4 text-xs font-bold text-slate-500">
                B
              </span>
            </div>

            {/* Jarum & Ikon Ka'bah Beranimasi */}
            <div
              style={{ transform: `rotate(${kaabahPointerRotation}deg)` }}
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-start py-2 transition-transform duration-300"
            >
              <div className="kaabah-beacon flex flex-col items-center">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-500/70 bg-amber-300 text-base shadow-md">
                  🕋
                </span>
                <span className="mt-0.5 rounded-full bg-emerald-950 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 shadow-xs">
                  KIBLAT
                </span>
              </div>

              <div className="mt-1 h-20 w-1 rounded-full bg-gradient-to-b from-amber-500 via-amber-400 to-emerald-700" />
            </div>

            {/* Titik pusat kompas */}
            <div className="z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-900 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            </div>
          </div>

          <div className="mt-3 text-center">
            {isAlignedWithKaabah ? (
              <span className="inline-block rounded-full bg-amber-400/30 px-3 py-1 text-xs font-extrabold text-amber-950">
                ✨ Lurus Menghadap Arah Ka&apos;bah
              </span>
            ) : (
              <p className="text-[11px] text-slate-600">
                {activeHeading !== null
                  ? `Arah hadap saat ini: ${Math.round(activeHeading)}° • Ikuti ikon 🕋`
                  : "Arahkan perangkat ke Utara (0°) lalu ikuti garis & ikon 🕋"}
              </p>
            )}
          </div>
        </div>

        {/* Informasi Angka, Koordinat & Uji Simulasi */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-emerald-900/10 bg-emerald-50/50 p-4">
            <div className="text-xs font-semibold text-emerald-800">
              Sudut Kiblat dari Utara Sejati
            </div>
            <div className="mt-1 text-3xl font-extrabold tabular-nums text-emerald-950">
              {qiblaBearing}°{" "}
              <span className="text-sm font-bold text-amber-700">
                ({cardinalLabel})
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Jarak lurus ke Ka&apos;bah:{" "}
              <strong className="font-bold text-emerald-900">
                {distanceKm.toLocaleString("id-ID")} km
              </strong>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 text-xs space-y-1.5">
            <div className="font-bold text-emerald-950">Lokasi &amp; Kompas</div>
            <div className="text-slate-700">{coords.label}</div>
            <div className="text-slate-500">{locStatus}</div>
            <div className="text-slate-500">{sensorStatus}</div>
          </div>

          {/* Simulasi putar arah kompas untuk pengujian di desktop/browser */}
          <div className="rounded-2xl border border-emerald-900/10 bg-emerald-50/30 p-3.5 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="qibla-sim-slider"
                className="font-bold text-emerald-950"
              >
                Simulasi Putar Arah Hadap
              </label>
              <span className="font-semibold tabular-nums text-emerald-800">
                {activeHeading !== null ? `${Math.round(activeHeading)}°` : "Auto"}
              </span>
            </div>

            <input
              id="qibla-sim-slider"
              type="range"
              min={0}
              max={359}
              value={activeHeading !== null ? Math.round(activeHeading) : 0}
              onChange={(e) => setManualHeading(Number(e.target.value))}
              className="w-full accent-emerald-700"
            />

            {manualHeading !== null && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setManualHeading(null)}
                  className="text-[11px] font-bold text-emerald-800 underline"
                >
                  Kembali ke sensor perangkat
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}