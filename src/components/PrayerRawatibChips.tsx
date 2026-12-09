import { RAWATIB_ITEMS, type WajibPrayerKey } from '../data/ibadahData';

type RawatibChipsProps = {
  prayer: WajibPrayerKey;
  checkedMap: Record<string, boolean>;
  onToggle: (id: string) => void;
};

export function PrayerRawatibChips({ prayer, checkedMap, onToggle }: RawatibChipsProps) {
  const list = RAWATIB_ITEMS.filter((item) => item.prayer === prayer);

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-emerald-900/10 pt-2.5">
      {list.map((item) => {
        const active = Boolean(checkedMap[item.id]);
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onToggle(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all duration-200 ${
              active
                ? 'border-amber-500/70 bg-amber-400/20 text-emerald-950 shadow-xs'
                : 'border-emerald-900/15 bg-white/80 text-slate-600 hover:border-emerald-600/40 hover:bg-emerald-50'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full transition-colors ${
                active ? 'bg-amber-500' : 'bg-slate-300'
              }`}
            />
            <span>{item.label}</span>
            <span className="text-[10px] opacity-70">({item.rakaat}r)</span>
          </button>
        );
      })}
    </div>
  );
}