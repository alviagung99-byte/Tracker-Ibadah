import React from 'react';

interface DayChartItem {
  iso: string;
  day: number;
  pct: number;
  puasa: boolean;
}

interface MonthlyChartCardProps {
  items: DayChartItem[];
  selectedDate: string;
  onSelectDate: (iso: string) => void;
}

export const MonthlyChartCard: React.FC<MonthlyChartCardProps> = ({
  items,
  selectedDate,
  onSelectDate,
}) => {
  return (
    <div className="chart-panel">
      <div className="chart-header-row">
        <span className="chart-title">Grafik Skor Harian</span>
        <span className="chart-hint">Klik batang untuk buka tanggal</span>
      </div>
      <div className="chart-bars-grid">
        {items.map((item) => {
          const heightPct = Math.max(item.pct, 6);
          const isSelected = item.iso === selectedDate;
          return (
            <button
              key={item.iso}
              type="button"
              title={`Tanggal ${item.day}: ${item.pct}%${item.puasa ? ' (Puasa)' : ''}`}
              onClick={() => onSelectDate(item.iso)}
              className={`chart-col ${isSelected ? 'is-selected' : ''}`}
            >
              <div className="chart-bar-track">
                <div
                  className={`chart-bar-fill ${item.puasa ? 'is-puasa' : ''}`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="chart-col-label">{item.day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};