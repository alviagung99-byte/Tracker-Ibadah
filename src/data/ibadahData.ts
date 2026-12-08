
export interface DailyQuote {
  arabic: string;
  translation: string;
  source: string;
}

export const DAILY_QUOTES: DailyQuote[] = [
  {
    arabic: 'إِنَّ اللَّهَ يُحِبُّ إِذَا عَمِلَ أَحَدُكُمْ عَمَلًا أَنْ يُتْقِنَهُ',
    translation: 'Sesungguhnya Allah mencintai apabila salah seorang di antara kalian mengerjakan suatu amalan dengan sungguh-sungguh.',
    source: 'HR. Baihaqi',
  },
  {
    arabic: 'أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ',
    translation: 'Amalan yang paling dicintai Allah adalah yang paling terus-menerus (istiqomah) meskipun sedikit.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    arabic: 'وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا',
    translation: 'Dan orang-orang yang bersungguh-sungguh untuk (mencari keridhaan) Kami, benar-benar akan Kami tunjukkan kepada mereka jalan-jalan Kami.',
    source: 'QS. Al-Ankabut: 69',
  },
  {
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    translation: 'Maka ingatlah kepada-Ku, Aku pun akan ingat kepadamu. Bersyukurlah kepada-Ku dan janganlah kamu ingkar.',
    source: 'QS. Al-Baqarah: 152',
  },
];

export const IBADAH_SUBTITLES: Record<string, string> = {
  subuh: 'Awal hari penuh keberkahan',
  dzuhur: 'Jeda ibadah di tengah aktivitas',
  ashar: 'Penjaga konsistensi siang hari',
  maghrib: 'Penutup hari menjelang malam',
  isya: 'Istirahat setelah menunaikan kewajiban',
  qobla_subuh: 'Sunnah fajar yang lebih baik dari dunia seisinya',
  dhuha: 'Sedekah untuk seluruh persendian',
  tahajjud: 'Keutamaan sepertiga malam terakhir',
  hajat: 'Munajat khusus atas segala keperluan',
  istighfar_100x: 'Membersihkan hati & membuka pintu lapang',
  baca_quran: 'Tilawah harian penenang jiwa',
  al_waqiah: 'Amalan rutin penjaga kecukupan',
  al_mulk: 'Bacaan malam sebelum tidur',
  ayat_kursi_3qul: 'Perlindungan dzikir pagi, petang & tidur',
};

export function getQuoteByDate(dateISO: string): DailyQuote {
  const dayNum = Number(dateISO.split('-')[2] || 1);
  return DAILY_QUOTES[(dayNum - 1) % DAILY_QUOTES.length];
}