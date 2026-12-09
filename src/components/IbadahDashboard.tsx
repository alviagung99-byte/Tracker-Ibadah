import { MonthlyChartCard } from './MonthlyChartCard';

interface DashboardChartItem {
  iso: string;
  day: number;
  pct: number;
  puasa: boolean;
}

interface IbadahDashboardProps {
  selectedMonth: string;
  selectedDate: string;
  currentScore: number;
  streakDays: number;
  puasaCount: number;
  wajibChecked: number;
  wajibTotal: number;
  sunnahChecked: number;
  sunnahTotal: number;
  dzikirChecked: number;
  dzikirTotal: number;
  rawatibChecked: number;
  rawatibTotal: number;
  rawatibMonthTotal: number;
  chartItems: DashboardChartItem[];
  onSelectDate: (iso: string) => void;
  onGoToRekap: () => void;
}

export function IbadahDashboard({
  selectedMonth,
  selectedDate,
  currentScore,
  streakDays,
  puasaCount,
  wajibChecked,
  wajibTotal,
  sunnahChecked,
  sunnahTotal,
  dzikirChecked,
  dzikirTotal,
  rawatibChecked,
  rawatibTotal,
  rawatibMonthTotal,
  chartItems,
  onSelectDate,
  onGoToRekap,
}: IbadahDashboardProps) {
  const wajibPct = wajibTotal > 0 ? Math.round((wajibChecked / wajibTotal) * 100) : 0;
  const sunnahPct = sunnahTotal > 0 ? Math.round((sunnahChecked / sunnahTotal) * 100) : 0;
  const dzikirPct = dzikirTotal > 0 ? Math.round((dzikirChecked / dzikirTotal) * 100) : 0;
  const rawatibPct = rawatibTotal > 0 ? Math.round((rawatibChecked / rawatibTotal) * 100) : 0;

  return (
    <section className="card dash-card">
      <div className="dash-head">
        <div>
          <span className="dash-kicker">Ringkasan Performa</span>
          <h2 className="score-date-title">Dashboard Ibadah • {selectedMonth}</h2>
          <p className="score-sub">
            Pantau konsistensi harian, capaian kategori, dan tren bulan ini dalam satu pandangan.
          </p>
        </div>
        <button type="button" onClick={onGoToRekap} className="quick-btn is-accent">
          Lihat Rekap Lengkap →
        </button>
      </div>

      {/* 4 Kartu KPI Utama */}
      <div className="dash-kpi-grid">
        <div className="dash-kpi-tile">
          <span className="dash-kpi-label">Skor Tanggal Dipilih</span>
          <strong className="dash-kpi-val">{currentScore}%</strong>
          <span className="dash-kpi-meta">{selectedDate}</span>
        </div>

        <div className="dash-kpi-tile">
          <span className="dash-kpi-label">Streak Aktif</span>
          <strong className="dash-kpi-val">{streakDays} hari</strong>
          <span className="dash-kpi-meta">Skor ≥ 50% beruntun</span>
        </div>

        <div className="dash-kpi-tile">
          <span className="dash-kpi-label">Puasa Tercatat</span>
          <strong className="dash-kpi-val">{puasaCount} hari</strong>
          <span className="dash-kpi-meta">Akumulasi bulan ini</span>
        </div>

        <div className="dash-kpi-tile">
          <span className="dash-kpi-label">Rawatib Tercatat</span>
          <strong className="dash-kpi-val">{rawatibMonthTotal}x</strong>
          <span className="dash-kpi-meta">
            {rawatibChecked}/{rawatibTotal} pada {selectedDate}
          </span>
        </div>
      </div>

      {/* Progres per Kategori */}
      <div className="dash-category-box">
        <div className="dash-category-heading">Capaian Kategori ({selectedDate})</div>

        <div className="dash-cat-row">
          <div className="dash-cat-top">
            <span>Sholat Wajib 5 Waktu</span>
            <strong>
              {wajibChecked}/{wajibTotal} ({wajibPct}%)
            </strong>
          </div>
          <div className="dash-bar-bg">
            <div className="dash-bar-fill is-emerald" style={{ width: `${wajibPct}%` }} />
          </div>
        </div>

        <div className="dash-cat-row">
          <div className="dash-cat-top">
            <span>Sholat Sunnah (Termasuk Rawatib)</span>
            <strong>
              {sunnahChecked}/{sunnahTotal} ({sunnahPct}%)
            </strong>
          </div>
          <div className="dash-bar-bg">
            <div className="dash-bar-fill is-gold" style={{ width: `${sunnahPct}%` }} />
          </div>
        </div>

        <div className="dash-cat-row">
          <div className="dash-cat-top">
            <span>Qobliyah &amp; Ba&apos;diyah ({selectedDate})</span>
            <strong>
              {rawatibChecked}/{rawatibTotal} ({rawatibPct}%)
            </strong>
          </div>
          <div className="dash-bar-bg">
            <div className="dash-bar-fill is-gold" style={{ width: `${rawatibPct}%` }} />
          </div>
        </div>

        <div className="dash-cat-row">
          <div className="dash-cat-top">
            <span>Dzikir &amp; Al-Qur&apos;an</span>
            <strong>
              {dzikirChecked}/{dzikirTotal} ({dzikirPct}%)
            </strong>
          </div>
          <div className="dash-bar-bg">
            <div className="dash-bar-fill is-teal" style={{ width: `${dzikirPct}%` }} />
          </div>
        </div>
      </div>

      {/* Grafik Batang Bulanan */}
      <MonthlyChartCard
        items={chartItems}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
      />
    </section>
  );
}