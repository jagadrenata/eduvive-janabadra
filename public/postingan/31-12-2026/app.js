/* Eduvive Instagram Day 1 — slide content + editor/export UI. */
const POSTS = [
  {
    id: 'utama-1', label: 'Utama 1', title: '2026-mu, apa kabar?', type: 'Carousel utama', time: '16.00 WIB', icon: 'sun',
    caption: 'Sebelum tahun berganti, gimana 2026-mu? Tulis satu hal yang kamu syukuri dan satu yang masih ingin kamu kejar. Nggak ada jawaban yang terlalu kecil.',
    tags: ['#RefleksiAkhirTahun', '#Resolusi2027', '#TargetHidup', '#Semangat2027', '#Eduvive'],
    slides: [
      { layout: 'cover', theme: 'light', kicker: '2027 SUDAH TIBA', title: '2026-mu,\napa kabar?', body: 'Sebelum kita ngomongin tahun ini, duduk sebentar, yuk →', photo: 'https://images.pexels.com/photos/4009901/pexels-photo-4009901.jpeg?auto=compress&cs=tinysrgb&w=1800', photoAlt: 'Secangkir teh di dekat jendela saat senja', foot: 'SATU JEDA KECIL UNTUK MELIHAT KE BELAKANG' },
      { layout: 'story', theme: 'light', kicker: 'REFLEKSI', title: 'Masih ingat yang kamu mau di Januari lalu?', body: 'Mungkin ada yang tercapai. Ada yang baru setengah jalan. Ada juga yang sudah lupa pernah ditulis. Semuanya wajar.', art: 'sticky', foot: 'SEMUA PROGRES PUNYA CERITANYA' },
      { layout: 'story', theme: 'dark', kicker: 'TIDAK HARUS SEMPURNA', title: 'Belum kesampaian bukan berarti kamu gagal.', body: 'Mungkin tahunmu berat: kerjaan, keluarga, sakit, kehilangan, atau sekadar capek. Dan kamu tetap sampai di sini.', photo: 'https://images.pexels.com/photos/32969502/pexels-photo-32969502.jpeg?auto=compress&cs=tinysrgb&w=1800', photoAlt: 'Seseorang duduk tenang di tangga batu dikelilingi tanaman hijau', foot: 'KAMU TETAP SAMPAI DI SINI' },
      { layout: 'story', theme: 'light', kicker: 'HITUNG JUGA YANG KECIL', title: 'Coba hitung yang jarang dihitung.', body: 'Satu hal yang berhasil kamu lewati. Satu hal yang kamu pelajari. Satu orang yang kamu jaga. Itu juga pencapaian.', art: 'jar', foot: 'PENCAPAIAN TIDAK SELALU BERBENTUK ANGKA' },
      { layout: 'study', theme: 'light', kicker: 'LEMBUT PADA DIRI SENDIRI', title: 'Lembut ke diri sendiri itu ada gunanya.', photo: 'https://images.pexels.com/photos/6237957/pexels-photo-6237957.jpeg?auto=compress&cs=tinysrgb&w=1800', photoAlt: 'Mahasiswa menulis catatan belajar di ruang terang', studyLabel: 'BUKTI RISET', studyTitle: 'Belajar setelah gagal', studyBody: 'Mahasiswa yang diajak memaklumi kegagalan tes justru belajar lebih lama untuk tes berikutnya.', source: 'BREINES & CHEN · 2012', foot: 'SELF-COMPASSION CAN SUPPORT LEARNING' },
      { layout: 'study', theme: 'dark', kicker: 'KEMAJUAN KECIL', title: 'Langkah kecil pun punya tenaga.', art: 'progress', studyLabel: 'BUKTI RISET', studyTitle: 'Kemajuan kecil menghidupkan semangat', studyBody: 'Dari hampir 12.000 catatan harian 238 pekerja, kemajuan dalam hal bermakna paling kuat menghidupkan motivasi.', source: 'AMABILE & KRAMER · THE PROGRESS PRINCIPLE', foot: 'SATU LANGKAH TETAPLAH KEMAJUAN' },
      { layout: 'story', theme: 'dark', kicker: 'ARAH, BUKAN HUKUMAN', title: 'Lalu buat apa punya target lagi?', body: 'Target itu arah. Tanpa arah, hari gampang habis untuk urusan yang sebenarnya kurang bermanfaat.', art: 'compass', foot: 'PILIH ARAH YANG BERARTI BUATMU' },
      { layout: 'story', theme: 'light', kicker: 'MOMEN AWAL YANG BARU', title: 'Tahun baru memang momen yang pas.', body: 'Peneliti menyebutnya fresh start effect: awal periode baru bisa mendorong kita mengejar cita-cita. Dorongannya bisa sebentar—pakai selagi hangat.', foot: 'MULAI BARU BOLEH DENGAN LANGKAH KECIL' },
      { layout: 'check', theme: 'light', kicker: 'TANYA DIRIMU', title: 'Cukup cari satu dulu.', body: 'Nggak perlu menjawab semuanya sekarang. Pilih satu pertanyaan yang terasa dekat.', items: ['Apa yang bikin lega kalau beres?', 'Untuk siapa kamu ingin jadi lebih baik?', 'Apa yang paling kamu sayangkan kalau ditunda lagi?'], foot: 'JAWAB PELAN-PELAN' },
      { layout: 'cta', theme: 'light', kicker: 'SATU LANGKAH BERIKUTNYA', title: 'Harapanmu boleh hidup lagi.', body: 'Apa satu hal yang masih ingin kamu perjuangkan? Tulis di kertas atau cerita di komentar. Besok kita susun pelan-pelan.', cta: 'TULIS SATU HARAPANMU', link: 'eduvive.digikarta.id', foot: 'EDUVIVE · TEMAN MENYUSUN TARGET' }
    ]
  },
  {
    id: 'sampingan-1a', label: 'Sampingan 1A', title: 'Rapor 2026', type: '2 slide · Refleksi', time: '13.00 WIB', icon: 'notebook',
    caption: 'Jujur saja, tidak ada yang menilai. Screenshot, jawab, lalu bawa jawaban nomor 5 ke rencana 12 minggumu.',
    tags: ['#Resolusi2027', '#RefleksiAkhirTahun', '#Eduvive'],
    slides: [
      { layout: 'cover', theme: 'light', kicker: 'RAPOR AKHIR TAHUN', title: 'Sebelum bikin resolusi baru, isi dulu rapor 2026.', body: 'Bukan untuk dinilai. Cukup untuk melihat apa yang ingin kamu bawa ke tahun depan.', art: 'report', foot: 'JUJUR SAJA. INI PUNYAMU.' },
      { layout: 'check', theme: 'light', kicker: 'ISI DENGAN TENANG', title: 'Lima hal untuk menutup 2026.', body: 'Jawab sejujurnya. Nggak ada yang menilai.', items: ['Apa yang selesai?', 'Apa yang berhenti di tengah jalan?', 'Di bulan ke berapa berhentinya?', 'Apa penyebabnya?', 'Apa yang pantas dicoba lagi 12 minggu ke depan?'], foot: 'SIMPAN JAWABAN NOMOR 5' }
    ]
  },
  {
    id: 'sampingan-1b', label: 'Sampingan 1B', title: 'Resolusi vs target', type: '1 slide · Edukasi', time: '19.00 WIB', icon: 'git-compare',
    caption: 'Tulis satu resolusimu di komentar, kami bantu ubah jadi target 12 minggu.',
    tags: ['#TargetHidup', '#12WeekYear', '#Eduvive'],
    slides: [
      { layout: 'compare', theme: 'light', kicker: 'BEDAKAN NIAT DAN LANGKAH', title: 'Resolusi atau target 12 minggu?', body: 'Sama-sama berangkat dari niat. Bedanya ada di ukuran dan langkah.', cards: [{ label: 'RESOLUSI', title: '“Aku mau rajin baca.”', body: 'Niat baik, tetapi belum punya ukuran dan ritme.' }, { label: 'TARGET 12 MINGGU', title: '“Tamat 4 buku.”', body: '250 halaman per buku · 12 halaman per hari · cek tiap minggu.', featured: true }], compareQuestion: 'KAMU TIM YANG MANA?', foot: 'CONTOH TARGET YANG BISA DICEK' }
    ]
  },
  {
    id: 'sampingan-1c', label: 'Sampingan 1C', title: 'Ganti “berhenti” jadi “mulai”', type: '2 slide · Riset', time: '21.00 WIB', icon: 'repeat',
    caption: 'Resolusi “berhenti” apa yang mau kamu ubah jadi “mulai”?',
    tags: ['#Resolusi2027', '#KebiasaanBaik', '#Eduvive'],
    slides: [
      { layout: 'cover', theme: 'light', kicker: 'CARA MENULIS TARGET', title: 'Cara menulis resolusi ternyata berpengaruh.', body: 'Coba ubah kalimat yang berfokus pada berhenti menjadi langkah yang ingin dimulai.', photo: 'https://images.pexels.com/photos/5999835/pexels-photo-5999835.jpeg?auto=compress&cs=tinysrgb&w=1800', photoAlt: 'Seseorang menulis rencana di buku catatan sambil menikmati kopi', foot: 'GESER UNTUK MELIHAT ANGKANYA →' },
      { layout: 'metric', theme: 'dark', kicker: 'HASIL STUDI · 2020', title: 'Mulai lebih mudah dijalankan.', body: 'Dalam studi di Swedia, resolusi berbasis tindakan “mulai” dilaporkan lebih berhasil.', metricA: '58,9%', metricALabel: 'MULAI MELAKUKAN', metricB: '47,1%', metricBLabel: 'BERHENTI / MENGHINDARI', example: '“Berhenti begadang” → “Mulai tidur pukul 22.30”.', source: 'OSCARSSON DKK. · PLOS ONE 2020', foot: 'ANGKA BERDASARKAN PENILAIAN DIRI PESERTA' }
    ]
  },
  {
    id: 'sampingan-1d', label: 'Sampingan 1D', title: 'Sebelum kembang api', type: '1 slide · Prompt', time: '23.00 WIB', icon: 'sparkles',
    caption: 'Satu kalimat dulu. Rencananya kita susun besok.',
    tags: ['#TahunBaru2027', '#Eduvive'],
    slides: [
      { layout: 'prompt', theme: 'dark', kicker: 'SEBELUM HITUNG MUNDUR', title: 'Sebelum hitung mundur...', body: 'Tulis satu kalimat untuk dirimu di akhir siklus pertama.', promptLabel: 'PADA 28 MARET 2027,', promptText: 'aku sudah ____________________.', foot: 'SIMPAN. BESOK KITA SUSUN LANGKAHNYA.' }
    ]
  },
  {
    id: 'tambahan-akhir-tahun', label: 'Tambahan', title: 'Target 2027?', type: '1 slide · Pertanyaan', time: 'Waktu fleksibel', icon: 'message-circle-question',
    caption: 'Hari ini hari terakhir di tahun 2026.\n\nUdah punya target untuk tahun 2027?',
    tags: ['#Resolusi2027', '#TargetHidup', '#Eduvive'],
    slides: [
      { layout: 'text-only', theme: 'dark', title: 'Hari ini hari terakhir di tahun 2026.', body: 'Udah punya target untuk tahun 2027?', hideFooter: true }
    ]
  }
];

const LOGO_SRC = 'data:image/png;base64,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';

const postList = document.getElementById('post-list');
let slidePreview = document.getElementById('slide-preview');
const thumbStrip = document.getElementById('thumb-strip');
const stage = document.getElementById('stage');
const exportHost = document.getElementById('export-host');
let activePostIndex = 0;
let activeSlideIndex = 0;
let exportBusy = false;
let toastTimer = null;

const iconSVG = (name) => {
  const paths = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
    notebook: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 7h8M8 11h8M8 15h5M4 7h2m-2 4h2m-2 4h2"/>',
    'git-compare': '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 9v3a3 3 0 0 0 3 3h6m-2-3 2 3-2 3M18 15v-3a3 3 0 0 0-3-3H9m2-3L9 9l2 3"/>',
    repeat: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
    sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 14l1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2z"/>',
    'message-circle-question': '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/><path d="M9.5 9a2.5 2.5 0 1 1 4.3 1.7c-.9.9-1.8 1.1-1.8 2.3m0 3h.01"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    'shield-check': '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    'folder-down': '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><path d="M12 10v7m-3-3 3 3 3-3"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9m-7 3v4m-2-2 2 2 2-2"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    'message-square-text': '<path d="M21 15a4 4 0 0 1-4 4H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/><path d="M8 9h8M8 13h5"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>', 'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7M5 12h14"/>', 'arrow-right': '<path d="M5 12h14m-7-7 7 7-7 7"/>'
  };
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.layers}</svg>`;
};

const esc = (value = '') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const titleMarkup = (slide) => {
  let text = esc(slide.title || '').replace(/\n/g, '<br>');
  if (slide.highlight) {
    const needle = esc(slide.highlight);
    const source = esc(slide.title || '').replace(/\n/g, '<br>');
    const at = source.indexOf(needle);
    if (at >= 0) text = `${source.slice(0, at)}<span class="mark">${needle}</span>${source.slice(at + needle.length)}`;
  }
  return text;
};

function artSVG(type) {
  const viewBoxes = {
    tea: '110 10 680 360',
    sticky: '186 32 536 294',
    stairs: '130 60 640 290',
    jar: '320 0 260 390',
    sprout: '145 25 620 345',
    progress: '125 15 680 345',
    compass: '250 0 400 390',
    door: '280 15 340 340',
    questions: '95 38 710 310',
    lantern: '340 0 220 380',
    report: '275 0 350 390',
    stopstart: '95 65 700 260',
    calendar: '250 15 400 345'
  };
  const vb = viewBoxes[type] || '0 0 900 390';
  const commonStart = `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ilustrasi dekoratif">`;
  const end = '</svg>';
  const arts = {
    tea: `<rect x="265" y="32" width="365" height="240" rx="18" fill="#e9e2d8" stroke="#bcb5ab" stroke-width="5"/><path d="M285 52h325v200H285z" fill="#f6f1e9"/><circle cx="515" cy="120" r="54" fill="#e5a276"/><path d="M286 218 400 125l96 92 73-58 42 49v44H286z" fill="#c8c0b4"/><path d="M130 302h650" stroke="#77736d" stroke-width="7" stroke-linecap="round"/><ellipse cx="448" cy="300" rx="115" ry="20" fill="#d8d0c5"/><path d="M370 252h132l-12 76H384z" fill="#fff" stroke="#343536" stroke-width="7"/><path d="M502 267h24a28 28 0 0 1 0 48h-31" fill="none" stroke="#343536" stroke-width="7"/><path d="M410 238c-18-20 17-22 0-44m44 44c-18-20 17-22 0-44" fill="none" stroke="#d83b43" stroke-width="6" stroke-linecap="round"/><path d="M345 332h190" stroke="#343536" stroke-width="6" stroke-linecap="round"/>`,
    sticky: `<rect x="206" y="54" width="194" height="245" rx="15" fill="#f4d8a6" transform="rotate(-7 206 54)"/><rect x="355" y="37" width="194" height="245" rx="15" fill="#fff" stroke="#d8d3ca" stroke-width="4"/><rect x="512" y="65" width="194" height="245" rx="15" fill="#f4d8d8" transform="rotate(7 512 65)"/><path d="m265 163 30 29 55-67" fill="none" stroke="#4f8063" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path d="M400 132h102m-102 42h85m-85 42h57" stroke="#79746e" stroke-width="8" stroke-linecap="round"/><path d="M565 155h88m-88 42h74m-74 42h54" stroke="#a58f8a" stroke-width="8" stroke-linecap="round"/>`,
    stairs: `<path d="M150 315h150v-56h130v-58h130v-58h130v-58h110" fill="none" stroke="#f1efeb" stroke-width="20" stroke-linejoin="round"/><path d="M150 315h150v-56h130v-58h130v-58h130v-58h110" fill="none" stroke="#d83b43" stroke-width="7" stroke-linejoin="round"/><circle cx="395" cy="103" r="27" fill="#d9b5a8"/><path d="M395 132v80m0-54-43 37m43-37 40 30m-40 24-28 63m28-63 41 55" fill="none" stroke="#f7f5f1" stroke-width="14" stroke-linecap="round"/><path d="M165 330h585" stroke="#777" stroke-width="5" stroke-linecap="round"/>`,
    jar: `<path d="M350 70h200v40l-18 20v177a35 35 0 0 1-35 35h-94a35 35 0 0 1-35-35V130l-18-20z" fill="#fff" stroke="#343536" stroke-width="7"/><path d="M355 205q95-34 190 0v102a35 35 0 0 1-35 35h-94a35 35 0 0 1-35-35z" fill="#f4d6a9"/><path d="m410 245 13-28 13 28 31 4-23 21 6 31-27-15-27 15 6-31-23-21z" fill="#d83b43"/><path d="m500 275 9-18 9 18 20 3-15 14 4 20-18-10-18 10 4-20-15-14z" fill="#fff"/><path d="M385 50h130" stroke="#343536" stroke-width="9" stroke-linecap="round"/><path d="M450 28v-18m-75 42-13-13m163 13 13-13" stroke="#d83b43" stroke-width="7" stroke-linecap="round"/>`,
    sprout: `<path d="M250 272q-46-25-86 0 23 45 76 34m410-34q46-25 86 0-23 45-76 34" fill="#ead8ce" stroke="#b7a99f" stroke-width="6"/><path d="M335 304q115 90 230 0" fill="none" stroke="#b7a99f" stroke-width="15" stroke-linecap="round"/><path d="M450 305V115" stroke="#4f8063" stroke-width="12" stroke-linecap="round"/><path d="M450 190q-125-10-122-105 100-18 122 105zm0-45q18-101 122-90 4 94-122 90z" fill="#719a78" stroke="#426d4d" stroke-width="5"/><path d="M450 115q-12-42-53-50" fill="none" stroke="#426d4d" stroke-width="5"/>`,
    progress: `<path d="M155 302h130v-55h130v-58h130v-58h130v-58h110" fill="none" stroke="#777" stroke-width="8" stroke-linejoin="round"/><path d="M190 302 315 246 445 188 575 130 705 73" fill="none" stroke="#ff999f" stroke-width="10" stroke-linecap="round"/><circle cx="190" cy="302" r="15" fill="#fff"/><circle cx="315" cy="246" r="15" fill="#fff"/><circle cx="445" cy="188" r="15" fill="#fff"/><circle cx="575" cy="130" r="15" fill="#fff"/><circle cx="705" cy="73" r="17" fill="#d83b43"/><path d="m675 72 30-34 30 34" fill="none" stroke="#ff999f" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M145 335h640" stroke="#777" stroke-width="5"/>`,
    compass: `<circle cx="450" cy="195" r="145" fill="#2b2d2e" stroke="#f1eee8" stroke-width="7"/><circle cx="450" cy="195" r="108" fill="none" stroke="#777" stroke-width="3" stroke-dasharray="7 12"/><path d="m450 78 39 117-39 117-39-117z" fill="#d83b43"/><path d="m450 78 39 117-39 0z" fill="#ffb2b5"/><circle cx="450" cy="195" r="15" fill="#fff"/><path d="M450 15v30m0 300v30M270 195h30m300 0h30" stroke="#f2eee7" stroke-width="7" stroke-linecap="round"/><text x="450" y="32" fill="#ff999f" text-anchor="middle" font-size="24" font-weight="900">N</text>`,
    door: `<rect x="300" y="35" width="300" height="300" rx="10" fill="#e8e1d7" stroke="#aaa096" stroke-width="6"/><rect x="330" y="65" width="240" height="270" rx="4" fill="#fff" stroke="#a69a8d" stroke-width="5"/><circle cx="454" cy="146" r="68" fill="#e5a276"/><path d="M333 298 420 220l67 55 61-70 22 24v106H333z" fill="#c2b7a8"/><path d="M470 205h100" stroke="#d83b43" stroke-width="8" stroke-linecap="round"/><circle cx="538" cy="203" r="8" fill="#d83b43"/>`,
    questions: `<rect x="115" y="58" width="205" height="270" rx="18" fill="#fff" stroke="#ded8d0" stroke-width="4"/><rect x="348" y="58" width="205" height="270" rx="18" fill="#fff" stroke="#ded8d0" stroke-width="4"/><rect x="580" y="58" width="205" height="270" rx="18" fill="#fff" stroke="#ded8d0" stroke-width="4"/><circle cx="217" cy="126" r="29" fill="#f7dddd"/><circle cx="450" cy="126" r="29" fill="#f7dddd"/><circle cx="682" cy="126" r="29" fill="#f7dddd"/><text x="217" y="137" text-anchor="middle" fill="#d83b43" font-size="31" font-weight="900">?</text><text x="450" y="137" text-anchor="middle" fill="#d83b43" font-size="31" font-weight="900">?</text><text x="682" y="137" text-anchor="middle" fill="#d83b43" font-size="31" font-weight="900">?</text><path d="M158 194h120m-120 30h90m-90 30h110M391 194h120m-120 30h90m-90 30h110M623 194h120m-120 30h90m-90 30h110" stroke="#aaa39b" stroke-width="7" stroke-linecap="round"/>`,
    lantern: `<path d="M450 40c-45 52-45 107 0 140 45-33 45-88 0-140z" fill="#d83b43"/><path d="M450 180v-60m0 60-34-30m34 30 34-30" stroke="#f7d4ac" stroke-width="6" stroke-linecap="round"/><path d="M450 180v150" stroke="#d9c9a4" stroke-width="6"/><path d="M380 330h140l-24 28h-92z" fill="#d83b43"/><path d="M450 35v-18m-30 28-12-13m72 13 12-13" stroke="#d83b43" stroke-width="6" stroke-linecap="round"/><circle cx="450" cy="190" r="88" fill="none" stroke="#d83b43" stroke-width="3" opacity=".25"/>`,
    report: `<rect x="296" y="28" width="310" height="340" rx="22" fill="#fff" stroke="#cfc8be" stroke-width="6"/><rect x="385" y="12" width="132" height="44" rx="12" fill="#d83b43"/><text x="451" y="42" text-anchor="middle" fill="#fff" font-size="20" font-weight="900" letter-spacing="3">RAPOR</text><path d="M345 110h210M345 160h210M345 210h210M345 260h210M345 310h210" stroke="#ded9d2" stroke-width="5"/><circle cx="328" cy="110" r="8" fill="#d83b43"/><circle cx="328" cy="160" r="8" fill="#d83b43"/><circle cx="328" cy="210" r="8" fill="#d83b43"/><circle cx="328" cy="260" r="8" fill="#d83b43"/><circle cx="328" cy="310" r="8" fill="#d83b43"/>`,
    stopstart: `<rect x="115" y="85" width="220" height="220" rx="25" fill="#292b2c"/><path d="M225 112 294 153v82l-69 41-69-41v-82z" fill="#d83b43"/><text x="225" y="207" text-anchor="middle" fill="#fff" font-size="26" font-weight="900">STOP</text><path d="M385 195h126" stroke="#d83b43" stroke-width="12" stroke-linecap="round"/><path d="m482 158 42 37-42 37" stroke="#d83b43" fill="none" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><rect x="560" y="85" width="220" height="220" rx="25" fill="#e4eee4"/><path d="m670 121 72 42v82l-72 41-72-41v-82z" fill="#568064"/><path d="M670 153v105m-33-34 33 34 33-34" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    calendar: `<rect x="270" y="52" width="360" height="290" rx="22" fill="#fff" stroke="#696767" stroke-width="5"/><rect x="270" y="52" width="360" height="70" rx="20" fill="#d83b43"/><path d="M350 35v42m200-42v42" stroke="#d83b43" stroke-width="14" stroke-linecap="round"/><text x="450" y="99" text-anchor="middle" fill="#fff" font-size="26" font-weight="900" letter-spacing="4">2027</text>${Array.from({length:12},(_,i)=>{const x=317+(i%4)*83,y=160+Math.floor(i/4)*56;return `<rect x="${x}" y="${y}" width="58" height="38" rx="8" fill="${i===0?'#f7dada':'#eeeae4'}"/><circle cx="${x+29}" cy="${y+19}" r="5" fill="${i===0?'#d83b43':'#aaa49b'}"/>`;}).join('')}`
  };
  return commonStart + (arts[type] || arts.tea) + end;
}

function renderSlide(s, index, total, post) {

  const number = String(index + 1).padStart(2, '0');
  const header = `<div class="s-head"><div class="s-brand"><img class="s-brand-mark" src="${LOGO_SRC}" alt="Logo Eduvive" /><span>EDUVIVE</span></div><div class="s-head-meta"><em></em><span></span><span>${number} / ${String(total).padStart(2,'0')}</span></div></div>`;
  const footerDots = `<div class="dots">${Array.from({length:Math.min(total,10)},(_,i)=>`<i class="${(Math.min(index,9)===i)?'active':''}"></i>`).join('')}</div>`;
  const footer = s.hideFooter ? '' : `<div class="s-footer"><span>EDUVIVE · RESOLUSI 2027</span>${footerDots}<span>${esc('SEMUA PROGRESS PUNYA CERITA')}</span></div>`;
  const main = `<div class="s-main">${s.kicker ? `<div class="s-kicker">${esc(s.kicker)}</div>` : ''}<h2 class="s-title">${titleMarkup(s)}</h2>${s.body ? `<p class="s-body">${esc(s.body)}</p>` : ''}</div>`;
  let inner = '';
  if (s.layout === 'cover' || s.layout === 'story') {
    const visual = s.photo
      ? `<div class="art-panel photo-panel"><img src="${esc(s.photo)}" alt="${esc(s.photoAlt || '')}" /></div>`
      : s.art ? `<div class="art-panel art-${esc(s.art)}">${artSVG(s.art)}</div>` : '';
    inner = `<div class="slide-stack ${visual ? 'has-visual' : 'no-visual'}">${main}${visual}</div>`;
  } else if (s.layout === 'study') {
    const studyArt = s.photo ? `<img src="${esc(s.photo)}" alt="${esc(s.photoAlt || '')}" />` : artSVG(s.art);
    inner = `${main}<div class="study-card"><div class="study-art">${studyArt}</div><div class="study-copy"><div class="study-label">${esc(s.studyLabel || 'CATATAN RISET')}</div><h3>${esc(s.studyTitle || '')}</h3><p>${esc(s.studyBody || '')}</p><span class="source">${esc(s.source || '')}</span></div></div>`;
  } else if (s.layout === 'check') {
    inner = `${main}<div class="check-list">${(s.items||[]).map((item,i)=>`<div class="check-item"><b>${String(i+1).padStart(2,'0')}</b><span>${esc(item)}</span></div>`).join('')}</div>`;
  } else if (s.layout === 'compare') {
    inner = `${main}<div class="compare-grid">${(s.cards||[]).map(card=>`<div class="compare-card ${card.featured?'featured':''}"><small>${esc(card.label)}</small><h3>${esc(card.title)}</h3><p>${esc(card.body)}</p></div>`).join('')}</div><div class="compare-question">${esc(s.compareQuestion || '')}</div>`;
  } else if (s.layout === 'prompt') {
    inner = `${main}<div class="prompt-box"><div class="prompt-label">${esc(s.promptLabel || '')}</div><p>${esc(s.promptText || '')}</p></div>`;
  } else if (s.layout === 'metric') {
    inner = `${main}<div class="metric-card"><div><div class="metric-big">${esc(s.metricA)}</div><div class="metric-sub">${esc(s.metricALabel)}</div><div class="metric-note">${esc(s.example || '')}</div></div><div class="metric-art"><svg viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg"><circle cx="110" cy="110" r="88" fill="none" stroke="#777" stroke-width="10"/><path d="M110 22a88 88 0 0 1 0 176" fill="none" stroke="#ff999f" stroke-width="14" stroke-linecap="round"/><text x="110" y="100" text-anchor="middle" fill="#fff" font-size="32" font-weight="900">${esc(s.metricB)}</text><text x="110" y="130" text-anchor="middle" fill="#aaa" font-size="13" font-weight="800">${esc(s.metricBLabel)}</text></svg></div><div class="metric-source">${esc(s.source || '')}</div></div>`;
  } else if (s.layout === 'cta') {
    inner = `<div class="s-main"><div class="s-kicker">${esc(s.kicker || '')}</div><h2 class="s-title">${titleMarkup(s)}</h2></div><div class="cta-panel"><p>${esc(s.body || '')}</p><div class="cta-link"><i>↗</i>${esc(s.cta || '')}</div></div>`;
  } else if (s.layout === 'text-only') {
    inner = `<div class="text-only-content"><h2 class="s-title">${titleMarkup(s)}</h2><p class="s-body">${esc(s.body || '')}</p></div>`;
  }
  return `<article class="slide-canvas theme-${esc(s.theme || 'light')} layout-${esc(s.layout || 'story')}">${header}${inner}${s.source && s.layout !== 'study' && s.layout !== 'metric' ? `<div class="s-footnote">${esc(s.source)}</div>` : ''}${footer}</article>`;
}


// Bridge used by the local Playwright server to render the exact slide DOM.
window.__EDUVIVE_EXPORT_META__ = POSTS.map(post => ({
  id: post.id, label: post.label, title: post.title,
  slides: post.slides.map(slide => ({ title: slide.title }))
}));
window.__EDUVIVE_EXPORT__ = async (postIndex, slideIndex) => {
  const post = POSTS[postIndex];
  if (!post || !post.slides[slideIndex]) throw new Error('Post atau slide tidak ditemukan.');

  const slideNode = document.createElement('div');
  slideNode.innerHTML = renderSlide(post.slides[slideIndex], slideIndex, post.slides.length, post).trim();
  const node = slideNode.firstElementChild;
  node.id = 'playwright-export-slide';
  node.style.setProperty('--scale', '1');
  node.style.transform = 'none';
  node.style.position = 'relative';
  node.style.left = '0';
  node.style.top = '0';
  node.style.width = '1080px';
  node.style.height = '1350px';

  // Remove editor UI so the screenshot contains only the slide.
  document.documentElement.classList.add('playwright-export-mode');
  document.body.className = 'playwright-export-mode';
  document.body.replaceChildren(node);

  // Wait for web fonts and all embedded photo assets before Chromium captures.
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 15000))]);
  }
  await Promise.all(Array.from(node.querySelectorAll('img')).map(img => new Promise((resolve, reject) => {
    let timer;
    const finish = () => {
      clearTimeout(timer);
      if (img.naturalWidth > 0) resolve();
      else reject(new Error(`Gambar gagal dimuat: ${img.currentSrc || img.src}. Periksa koneksi internet.`));
    };
    if (img.complete) finish();
    else {
      timer = setTimeout(() => reject(new Error(`Waktu tunggu gambar habis: ${img.src}. Periksa koneksi internet.`)), 20000);
      img.addEventListener('load', finish, { once: true });
      img.addEventListener('error', finish, { once: true });
    }
  })));
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  document.body.dataset.exportReady = 'true';
  return { post: post.id, slide: slideIndex + 1, width: 1080, height: 1350 };
};

function renderPostList() {
  postList.innerHTML = POSTS.map((post, i) => `
    <button class="post-item ${i===activePostIndex?'active':''}" data-post="${i}" type="button">
      <span class="post-symbol">${iconSVG(post.icon)}</span>
      <span class="post-detail"><strong>${esc(post.label)} · ${esc(post.title)}</strong><small>${esc(post.time)} · ${post.slides.length} slide${post.slides.length>1?'':' '}</small></span>
    </button>`).join('');
  postList.querySelectorAll('[data-post]').forEach(btn => btn.addEventListener('click', () => selectPost(Number(btn.dataset.post))));
}

function renderThumbs() {
  const post = POSTS[activePostIndex];
  thumbStrip.innerHTML = post.slides.map((s,i)=>{
    const theme = s.theme === 'dark' ? '#171819' : s.theme === 'red' ? '#c9323c' : '#fbfaf8';
    const titleColor = s.theme === 'dark' || s.theme === 'red' ? '#fff' : '#171819';
    return `<button class="thumb ${i===activeSlideIndex?'active':''}" type="button" data-slide="${i}" aria-label="Pilih slide ${i+1}"><div class="thumb-mini" style="background:${theme};color:${titleColor}"><div class="mini-brand"></div><div class="mini-title">${esc(s.title.split('\n')[0])}</div><div class="mini-line"></div></div><span class="thumb-index">${String(i+1).padStart(2,'0')}</span></button>`;
  }).join('');
  thumbStrip.querySelectorAll('[data-slide]').forEach(btn => btn.addEventListener('click', () => selectSlide(Number(btn.dataset.slide))));
}

function updateScale() {
  const canvas = slidePreview;
  if (!canvas || !stage) return;
  const scale = stage.clientWidth / 1080;
  canvas.style.setProperty('--scale', scale);
}

function selectPost(index) {
  activePostIndex = index;
  activeSlideIndex = 0;
  const post = POSTS[index];
  document.getElementById('post-kicker').textContent = `${post.type.toUpperCase()} · ${post.time.toUpperCase()}`;
  document.getElementById('post-title').textContent = post.title;
  document.getElementById('slide-total').textContent = String(post.slides.length).padStart(2,'0');
  document.getElementById('caption-text').textContent = post.caption;
  document.getElementById('caption-tags').innerHTML = post.tags.map(tag=>`<span>${esc(tag)}</span>`).join('');
  renderPostList();
  renderThumbs();
  selectSlide(0, false);
}

function selectSlide(index, rerenderThumbs = true) {
  const post = POSTS[activePostIndex];
  activeSlideIndex = Math.max(0, Math.min(index, post.slides.length - 1));
  slidePreview.outerHTML = renderSlide(post.slides[activeSlideIndex], activeSlideIndex, post.slides.length, post);
  // Restore stable ID after replacing the preview node.
  const newPreview = document.querySelector('.stage .slide-canvas');
  newPreview.id = 'slide-preview';
  newPreview.setAttribute('aria-label', `Pratinjau slide ${activeSlideIndex + 1}`);
  slidePreview = newPreview;
  Object.assign(newPreview.style, {'--scale': String(stage.clientWidth / 1080)});
  document.getElementById('slide-count').textContent = String(activeSlideIndex+1).padStart(2,'0');
  document.getElementById('position-label').textContent = `Slide ${activeSlideIndex+1} dari ${post.slides.length}`;
  document.getElementById('position-hint').textContent = activeSlideIndex === 0 ? 'Slide pembuka postingan.' : activeSlideIndex === post.slides.length-1 ? 'Slide penutup postingan.' : 'Gunakan panah atau pilih thumbnail.';
  if (rerenderThumbs) renderThumbs();
  updateScale();
}

function moveSlide(delta) {
  const max = POSTS[activePostIndex].slides.length;
  selectSlide((activeSlideIndex + delta + max) % max);
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toast.classList.remove('show'), 2600);
}

function setExportProgress(value, label) {
  const box = document.getElementById('export-progress');
  box.hidden = false;
  document.getElementById('progress-fill').style.width = `${Math.max(0,Math.min(100,value))}%`;
  document.getElementById('progress-label').textContent = label;
}

function filenameSlug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}

async function downloadFromPlaywright(url, fallbackFilename) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error('Server ekspor Playwright belum berjalan. Jalankan `npm install`, `npx playwright install chromium`, lalu `npm start` dan buka http://localhost:4173.');
  }
  if (!response.ok) {
    const message = await response.text().catch(() => 'Ekspor gagal.');
    throw new Error(message || `Ekspor gagal (${response.status}).`);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;
  const urlObject = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = urlObject;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(urlObject), 10000);
}


async function downloadCurrent() {
  if (exportBusy) return;
  exportBusy = true;
  const btn = document.getElementById('download-current');
  btn.disabled = true;
  try {
    const post = POSTS[activePostIndex];
    setExportProgress(20, 'Chromium sedang mengambil screenshot 1080 × 1350…');
    await downloadFromPlaywright(`/api/export/current?post=${activePostIndex}&slide=${activeSlideIndex}`, `${filenameSlug(post.title)}-${String(activeSlideIndex+1).padStart(2,'0')}.png`);
    setExportProgress(100, 'Screenshot PNG selesai.');
    showToast('Screenshot PNG berhasil diunduh.');
  } catch (error) {
    console.error(error); showToast(error.message || 'Ekspor gagal.');
  } finally {
    exportBusy = false; btn.disabled = false;
    setTimeout(()=>{document.getElementById('export-progress').hidden=true;}, 2200);
  }
}

async function downloadZip(kind, postIndex = null, filename = 'eduvive-export.zip') {
  if (exportBusy) return;
  exportBusy = true;
  const buttons = ['download-current','download-post','download-day'].map(id=>document.getElementById(id));
  buttons.forEach(btn=>btn.disabled=true);
  try {
    setExportProgress(15, 'Chromium sedang merender slide satu per satu…');
    const endpoint = kind === 'post' ? `/api/export/post?post=${postIndex}` : '/api/export/day';
    await downloadFromPlaywright(endpoint, filename);
    setExportProgress(100, 'File ZIP berhasil disiapkan.');
    showToast('Ekspor ZIP Playwright berhasil diunduh.');
  } catch (error) {
    console.error(error); showToast(error.message || 'Ekspor ZIP gagal.');
  } finally {
    exportBusy = false; buttons.forEach(btn=>btn.disabled=false);
    setTimeout(()=>{document.getElementById('export-progress').hidden=true;}, 2600);
  }
}

async function copyCaption() {
  const text = `${POSTS[activePostIndex].caption}\n\n${POSTS[activePostIndex].tags.join(' ')}`;
  try { await navigator.clipboard.writeText(text); showToast('Caption dan hashtag disalin.'); }
  catch { showToast('Clipboard tidak tersedia di browser ini.'); }
}

document.getElementById('prev-slide').addEventListener('click',()=>moveSlide(-1));
document.getElementById('next-slide').addEventListener('click',()=>moveSlide(1));
document.getElementById('prev-slide-bottom').addEventListener('click',()=>moveSlide(-1));
document.getElementById('next-slide-bottom').addEventListener('click',()=>moveSlide(1));
document.getElementById('download-current').addEventListener('click',downloadCurrent);
document.getElementById('download-post').addEventListener('click',()=>downloadZip('post', activePostIndex, `${filenameSlug(POSTS[activePostIndex].label+'-'+POSTS[activePostIndex].title)}.zip`));
document.getElementById('download-day').addEventListener('click',()=>downloadZip('day', null, 'eduvive-hari-1-semua-postingan.zip'));
document.getElementById('copy-caption').addEventListener('click',copyCaption);
window.addEventListener('resize',updateScale);
document.addEventListener('keydown',event=>{
  if (event.target.matches('input,textarea,select')) return;
  if (event.key === 'ArrowLeft') moveSlide(-1);
  if (event.key === 'ArrowRight') moveSlide(1);
});

renderPostList();
selectPost(0);
document.querySelectorAll('[data-lucide]').forEach(node => { node.outerHTML = iconSVG(node.getAttribute('data-lucide')); });
