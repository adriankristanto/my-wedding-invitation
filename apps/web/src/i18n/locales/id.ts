import type { Translation } from "./en";
import { storyNotesId } from "./storyNotes.id";

import { couple, wedding, weddingDetails } from "../../wedding";

const { groom, bride } = wedding;
const details = weddingDetails("id-ID");

export const id = {
  pageTitle: `Undangan Pernikahan ${couple}`,
  skipToContent: "Langsung ke isi undangan",
  nav: {
    homeLinkLabel: "Kembali ke halaman utama undangan",
    languageButtonLabel: "Ganti bahasa",
    muteLabel: "Matikan suara",
    unmuteLabel: "Nyalakan suara"
  },
  loading: {
    open: "Ketuk untuk membuka undangan",
    withMusic: "Dibuka dengan musik",
    muted: "Dibuka tanpa suara",
    status: "Memuat undangan Anda…"
  },
  hero: {
    photoAlt: `${groom.first} dan ${bride.first} berpelukan di pantai saat matahari terbenam`,
    shortcuts: "Pintasan undangan",
    greeting: "Yth.",
    welcomeBody:
      "Dengan penuh sukacita, kami mengundang Anda untuk merayakan hari pernikahan kami. Kehadiran Anda akan membuat hari itu semakin istimewa.",
    playCta: "Jelajahi kisah kami",
    rsvpCta: "RSVP",
    myRsvpCta: "RSVP & Ucapan Saya",
    weddingDetailsLink: "Detail Acara",
    galleryLink: "Galeri"
  },
  reset: {
    outdated:
      "Permainan sudah diatur ulang di tab lain. Muat ulang halaman agar progres baru tersimpan. Kirim formulir yang sedang Anda isi sebelum memuat ulang.",
    failed:
      "Permainan tidak bisa diatur ulang di browser ini. Coba lagi atau lanjutkan tanpa mengatur ulang.",
    continue: "Lanjut tanpa memuat ulang"
  },
  credits: {
    label: "Tim kreatif",
    builtBy: "Dikembangkan oleh",
    designedBy: "Didesain oleh",
    madeWithLove: "Dibuat dengan cinta"
  },
  notifications: {
    dismiss: "Tutup notifikasi",
    review: "Periksa",
    rsvpSaved: "RSVP Anda tersimpan.",
    wishSaved: "Terima kasih! Ucapan Anda tersimpan.",
    avatarSaved: "Avatar Anda tersimpan.",
    rsvpConflict:
      "Konfirmasi atau batas jumlah tamu Anda berubah. Periksa kembali formulir sebelum menyimpan.",
    rsvpError: "RSVP belum tersimpan.",
    wishError: "Ucapan belum tersimpan.",
    avatarError: "Avatar belum tersimpan."
  },
  errors: {
    textTooLong: "Persingkat ke {{count}} karakter.",
    textTooLarge: "Persingkat teks ini.",
    missingTokenTitle: "Buka Undangan Pribadi Anda",
    missingTokenBody:
      "Silakan buka tautan yang kami kirimkan kepada Anda untuk melihat undangan pernikahan kami.",
    notFoundTitle: "Undangan Tidak Ditemukan",
    notFoundBody:
      "Kami tidak dapat menemukan undangan ini. Mohon periksa kembali tautan yang Anda terima.",
    genericTitle: "Terjadi Kesalahan",
    genericBody: "Undangan Anda belum bisa dimuat. Silakan coba lagi.",
    routeLoadBody:
      "Halaman ini belum bisa dimuat. Silakan muat ulang atau kembali ke undangan.",
    reload: "Muat ulang",
    backHome: "Kembali ke undangan",
    retry: "Coba lagi"
  },
  details: {
    ...details,
    schedule: "Jadwal acara pernikahan",
    gallery: "Galeri foto pranikah",
    countdownLabel: "Hitung mundur menuju hari pernikahan",
    sunsetAlt: `${groom.first} dan ${bride.first} berpelukan saat matahari terbenam`,
    calendarDescription: `Pemberkatan nikah di ${details.matrimonyLocation} (${details.matrimonyTime}) dilanjutkan dengan resepsi di ${details.receptionLocation} (${details.receptionTime}). Lihat lokasi di Google Maps {{url}}`,
    eyebrow: "Kami mengundang Anda untuk menghadiri",
    title: `Pernikahan ${couple}`,
    groomLabel: "Mempelai Pria",
    groomParents: `Putra dari Bapak ${groom.father} dan Ibu ${groom.mother}`,
    brideLabel: "Mempelai Wanita",
    brideParents: `Putri dari Bapak ${bride.father} dan Ibu ${bride.mother}`,
    story: {
      photo1Alt: `${groom.first} dan ${bride.first} bergandengan tangan di bawah air terjun`,
      photo2Alt: `${groom.first} dan ${bride.first} tersenyum sambil menempelkan dahi`,
      photo3Alt: `Benang merah melilit tangan ${groom.first} dan ${bride.first}`,
      photo4Alt: `${groom.first} dan ${bride.first} berpelukan di tengah sawah bertingkat yang bermandikan cahaya matahari`,
      caption1Line1: "Dulu terpisah jarak",
      caption1Line2: "Kini berdampingan",
      caption2Line1: "Dua jiwa",
      caption2Line2: "Satu cinta",
      caption3Line1: "Seutas benang merah",
      caption3Line2: "Menautkan takdir kita",
      caption4Line1: "Merayakan cinta",
      caption4Line2: "Untuk selamanya"
    },
    celebrateEyebrow: "Rayakan bersama kami",
    weddingDayTitle: "Hari Pernikahan Kami",
    quote:
      "“Di sinilah kami akan mengucap janji dan merayakan cinta bersama orang-orang terkasih.”",
    venueTitle: "Lokasi Acara",
    openMaps: "Buka di Google Maps",
    matrimonyTitle: "Pemberkatan Nikah",
    receptionTitle: "Resepsi Pernikahan",
    saveTheDateEyebrow: "Catat tanggalnya",
    countdown: {
      days: "Hari",
      hours: "Jam",
      mins: "Menit",
      secs: "Detik",
      today: "Hari yang kami nantikan telah tiba!",
      past: "Terima kasih sudah ikut merayakan hari pernikahan kami!"
    },
    saveToCalendar: "Simpan ke kalender"
  },
  rsvp: {
    eyebrow: "RSVP",
    title: "Konfirmasi Kehadiran",
    confirmedTitle: "Konfirmasi Anda Sudah Kami Terima",
    unsavedTitle: "Perubahan Belum Tersimpan",
    savedResponse: "Jawaban terakhir yang tersimpan: {{response}}",
    confirmedSubtitle:
      "Ada perubahan? Silakan perbarui jawaban Anda di bawah ini.",
    question: "Apakah Anda akan hadir?",
    yesOption: "Hadir",
    noOption: "Tidak hadir",
    yesMessage: "Sampai jumpa di hari pernikahan kami!",
    noMessage: "Sayang sekali kita belum bisa bertemu.",
    submitHint: "Silakan kirim konfirmasi Anda di bawah ini.",
    updateHint: "Untuk menyimpan perubahan, ketuk “Perbarui konfirmasi”.",
    seatsLabel: "Jumlah tamu yang hadir",
    seatsPlaceholder: "Pilih jumlah tamu",
    seatsRequired: "Silakan pilih jumlah tamu yang akan hadir.",
    oneSeat: "{{count}} orang",
    seatsReserved: "{{count}} orang",
    confirmCount: "Mohon konfirmasi jumlah tamu yang akan hadir.",
    seatsHint:
      "Undangan ini berlaku untuk maksimal {{count}} orang, termasuk Anda.",
    dietaryLabel: "Alergi atau pantangan makanan",
    dietaryPlaceholder: "Tulis di sini (opsional)…",
    submit: "Kirim konfirmasi",
    updateSubmit: "Perbarui konfirmasi",
    submitting: "Mengirim…",
    viewConfirmedLink: "Lihat ucapan & avatar",
    selectRequired: "Silakan pilih apakah Anda akan hadir.",
    validationError: "Mohon periksa kembali isian Anda dan coba lagi."
  },
  confirmed: {
    pagination: "Halaman ucapan tamu",
    eyebrow: "RSVP",
    title: "Terima Kasih atas Konfirmasi Anda",
    unconfirmedTitle: "Kami Menantikan Kabar Anda",
    rsvpPendingNotice: "Menyimpan perubahan…",
    retryRsvpCta: "Periksa dan kirim ulang",
    responsePrefix: "Jawaban Anda:",
    attendingYes: "Hadir",
    attendingNo: "Tidak dapat hadir",
    notConfirmedYet: "Belum dikonfirmasi",
    attendanceSummary: "Jumlah tamu yang hadir: {{count}}",
    seatsSummary: "Kami menyediakan tempat untuk {{count}} orang.",
    dietarySummary: "Alergi atau pantangan makanan Anda: {{notes}}",
    changePrompt: "Ingin mengubah jawaban?",
    unconfirmedPrompt: "Belum mengonfirmasi kehadiran?",
    changeCta: "Ubah konfirmasi",
    rsvpNowCta: "Konfirmasi sekarang",
    wishEyebrow: "Tinggalkan pesan untuk kami",
    wishTitle: "Doa dan Ucapan",
    wishSubtitle:
      "Kami ingin menyimpan doa dan ucapan Anda sebagai bagian dari kisah kami.",
    wishLabel: "Ucapan Anda untuk kedua mempelai",
    wishPlaceholder: "Tulis doa dan ucapan Anda di sini…",
    wishSubmit: "Kirim ucapan",
    wishUpdate: "Perbarui ucapan",
    wishSubmitting: "Mengirim…",
    wishValidationError: "Silakan tulis ucapan.",
    guestsHeading: "Ucapan dari para tamu",
    wishesLoading: "Memuat ucapan…",
    wishesEmpty: "Jadilah yang pertama memberi ucapan untuk kami!",
    wishesLoadError: "Ucapan dari para tamu belum bisa dimuat.",
    previousPage: "Halaman sebelumnya",
    nextPage: "Halaman berikutnya",
    avatarEyebrow: "Avatar Anda",
    avatarTitle: "Ikut Bermain Bersama Kami",
    avatarBody:
      "Buat avatar untuk bergabung dalam kisah kami! Tamu lain bisa mengetuknya untuk melihat nama dan ucapan Anda, jika ada.",
    savedAvatarBody:
      "Tamu lain bisa mengetuk avatar Anda untuk melihat nama Anda dan membaca ucapan Anda, jika ada.",
    createAvatarCta: "Buat avatar saya",
    editAvatarCta: "Ubah avatar saya",
    retryAvatarCta: "Periksa dan simpan ulang",
    avatarPendingNotice: "Menyimpan avatar…",
    playGameCta: "Langsung bermain",
    yourAvatarBadge: "Anda",
    avatarShelfLabel: "Deretan avatar para tamu yang berjalan melintasi layar"
  },
  avatar: {
    tones: {
      fair: "Cerah",
      peach: "Persik muda",
      warm: "Krem hangat",
      brown: "Cokelat sedang",
      deep: "Cokelat tua",
      golden: "Sawo matang keemasan"
    },
    colors: {
      ivory: "Putih gading",
      sage: "Hijau sage",
      gold: "Kuning keemasan",
      pink: "Merah muda",
      teal: "Biru kehijauan",
      red: "Merah tua",
      brown: "Cokelat kastanye",
      charcoal: "Hitam arang"
    },
    hairStyles: {
      spiky: "Pendek berdiri",
      pompadour: "Disisir ke belakang",
      curly: "Keriting afro",
      bob: "Bob sebahu",
      long: "Panjang lurus",
      pigtails: "Kuncir dua",
      parted: "Belah tengah",
      buzz: "Cepak",
      bun: "Cepol samping"
    },
    accessories: {
      flower: "Bunga",
      scarf: "Syal",
      glasses: "Kacamata",
      helmet: "Helm",
      foxMask: "Topeng rubah",
      quokkaMask: "Topeng quokka",
      beard: "Janggut",
      mustache: "Kumis"
    },
    createTitle: "Buat Avatar Anda",
    editTitle: "Ubah Avatar Anda",
    closeLabel: "Tutup pengaturan avatar",
    tabsLabel: "Kategori pengaturan avatar",
    tabSkinHair: "Kulit & Rambut",
    tabOutfit: "Busana",
    tabAccessories: "Aksesori",
    previewLabel: "Pratinjau avatar Anda",
    randomize: "Acak tampilan",
    skinToneHeading: "Pilih warna kulit",
    hairHeading: "Pilih gaya dan warna rambut",
    hairStyleGroupLabel: "Gaya rambut",
    hairColorGroupLabel: "Warna rambut",
    topColorHeading: "Pilih warna atasan",
    bottomHeading: "Pilih model dan warna bawahan",
    bottomTypeGroupLabel: "Model bawahan",
    bottomTrousers: "Celana",
    bottomSkirt: "Rok",
    bottomColorGroupLabel: "Warna bawahan",
    shoesColorHeading: "Pilih warna sepatu",
    accessoriesHeading: "Pilih aksesori",
    accessoriesHint:
      "Topeng atau helm menggantikan aksesori wajah lainnya. Syal tetap bisa dipakai.",
    nextCta: "Lanjut",
    createCta: "Buat avatar saya",
    saveCta: "Simpan avatar saya",
    savingCta: "Menyimpan…",
    validationError: "Mohon periksa pilihan avatar Anda dan coba lagi."
  },
  game: {
    guide: {
      skip: "Lewati",
      skipLabel: "Lewati panduan",
      replay: "Ulangi panduan",
      move: "Ketuk jalan atau geser joystick untuk berjalan.",
      arrow: "Ikuti arah panah untuk menemui {{name}}.",
      thread: "Ikuti benang merah untuk menemui {{name}}.",
      camera: "Ketuk kamera untuk mengumpulkan kenangan.",
      collectible: "Ketuk benda yang bersinar untuk mengumpulkan kenangan.",
      npc: "Kenali tamu kami! Ketuk avatar untuk melihat nama dan ucapan, jika ada.",
      memories: "Buka Kenangan untuk melihat yang sudah kamu temukan.",
      interact: "Ketuk Interaksi untuk melanjutkan.",
      partner: "Ketuk {{name}} untuk melanjutkan."
    },
    found: "Ditemukan {{number}}/{{total}}",
    guestLabel: "Tamu undangan",
    guestJoined: "Tamu ini ikut menjadi bagian dari kisah kami.",
    discovered: "Kamu menemukan kenangan baru!",
    secretFound: "Kamu menemukan kenangan RAHASIA!",
    discoverHint: "Tersimpan di “Kenangan”.",
    continue: "Lanjut",
    readMemory: "Baca kisah",
    storyFound: "Cerita baru!",
    tapRead: "Ketuk untuk baca",
    sparkleHint: "Lewati benda yang berkilau untuk menemukan cerita kami.",
    hardHat: "Helm proyek",
    next: "Ketuk untuk lanjut",
    collectibles: "Koleksi",
    storyNotes: "Catatan",
    wishes: "Ucapan",
    close: "Tutup",
    back: "Kembali",
    locked: "Belum terbuka",
    secret: "Rahasia",
    notesHint:
      "Teruslah berjalan untuk menemukan lebih banyak catatan tentang perjalanan kami berdua.",
    wishesHint:
      "Di sini kamu bisa membaca ucapan dari para tamu yang ada di permainan ini.",
    stories: storyNotesId,
    unread: "Kenangan yang belum dibaca: {{total}}",
    newNote: "Baru",
    discoveredNotes: "Catatan ditemukan",
    perspective: "Sudut pandang",
    chapters: {
      ch1: "Awal Pertemuan",
      ch2: "Sebelum Jadian",
      ch3: "Akhirnya Jadian",
      ch4: "Hubungan Jarak Jauh",
      ch5: "Lamaran"
    },
    encounterStory:
      "Waktu pertama kali bertemu, kami berdua sama sekali nggak menyangka pertemuan itu akan begitu berarti. Awalnya cuma saling menyapa. Lalu kami mulai mengobrol, tertawa bersama, dan ingin tahu lebih banyak tentang satu sama lain. Ternyata dari sapaan sederhana itu, kisah kami dimulai.",
    collectibleStories: {
      camera: { title: "Pertemuan Pertama", body: "$t(game.encounterStory)" },
      laptop: {
        title: "Ajari Aku Coding, Dong",
        body: `Waktu ${groom.first} di Australia, ${bride.first} minta diajari coding. Tak lama kemudian, kami hampir tiap hari ketemu di Discord dan main gim sampai larut malam. Kalau ditanya seberapa banyak yang kami pelajari soal coding, kami juga kurang yakin.`
      },
      car: {
        title: `Di Mobil ${bride.first}`,
        body: `Tanggal 16 Januari 2025, kami berdua ada di parkiran hotel tempat keluarga ${groom.first} menginap. ${groom.first} sudah latihan mau bilang apa. Begitu duduk di sebelah ${bride.first} di mobilnya, semua yang dilatih langsung hilang dari ingatan. Entah bagaimana, ${groom.first} akhirnya berhasil mengajak ${bride.first} pacaran. Dan ${bride.first} bilang iya.`
      },
      ticket: {
        title: "Dua Tiket YOASOBI",
        body: `Saat ${groom.first} memberinya dua tiket konser YOASOBI sebagai hadiah Natal, ${bride.first} nggak tahu kalau ${groom.first} berencana menyatakan perasaannya di konser itu. Lalu ${groom.first} sadar, beberapa hari setelah konser dia sudah harus kembali ke Australia. Jadi dia memajukan rencananya ke bulan Januari. Waktu kami nonton YOASOBI di Jakarta, kami sudah pacaran.`
      },
      ring: {
        title: "Kali Ini Ada Bunganya",
        body: `Hampir seharian pada 31 Mei 2026, ${bride.first} bertanya-tanya kenapa ${groom.first} belum menelepon. Padahal ${groom.first} sudah mendarat di Taiwan pagi itu dan sedang berusaha merahasiakan kedatangannya. Malamnya, dengan latar Taipei 101, ${groom.first} melamar ${bride.first}. Kali ini dia ingat membawa bunga.`
      },
      kiss: {
        title: "Ciuman Pengantin",
        body: `Sudah nggak terhitung berapa kali kami mengucapkan selamat malam lewat layar. Pada ${details.weddingDate}, tepat dua tahun setelah obrolan di mobil itu, akhirnya kami bisa berciuman sebagai suami istri. Terima kasih sudah jadi bagian dari kisah kami.`
      }
    },
    camera: "Kamera",
    laptop: "Laptop",
    car: "Mobil merah",
    ticket: "Tiket",
    ring: "Cincin dan buket bunga",
    kiss: "Ciuman",
    quit: "Keluar dari permainan dan buka halaman RSVP?",
    toRsvp: "Buka halaman RSVP",
    return: "Kembali bermain",
    incoming: "Panggilan video masuk…",
    receive: "Angkat",
    endCallHint: "Ketuk untuk menutup",
    endCall: "Akhiri panggilan",
    callTitle: "Panggilan video jarak jauh",
    greeting: "Gimana di Swiss?",
    reply: "Bagus banget!",
    invitation: "Jadi iri! Ajak aku, dong!",
    wish: "Andai kamu di sini 🇨🇭",
    proposal: `Kejutan! ${bride.first}, aku cinta kamu. Aku ingin menghabiskan sisa hidupku bersamamu.\n\nMaukah kamu menikah denganku?`,
    thanks: "Terima kasih sudah bermain",
    yes: "Dia bilang iya!",
    ending: "Kisah kami masih berlanjut",
    completeStory: "Mari rayakan bersama\ndi hari pernikahan kami",
    rsvpNow: "RSVP sekarang",
    selectEyebrow: "Pilih",
    selectTitle: "Sudut pandang",
    adrianName: groom.first,
    josephineName: bride.first,
    adrianPov: `Sudut pandang ${groom.first}`,
    josephinePov: `Sudut pandang ${bride.first}`,
    selectCaption: `Ikuti kisah cinta kami dari sudut pandang ${groom.first} atau ${bride.first}.`,
    playCta: "Mulai bermain",
    chapterLabel: "Bab {{number}}",
    loadingMap: "Memuat bab berikutnya…",
    mapFailed: "Bab berikutnya gagal dimuat.",
    loadingWorld: "Menyiapkan cerita…",
    loadErrorTitle: "Cerita gagal dimuat",
    loadErrorMessage:
      "Sebagian gambar belum bisa dimuat. Periksa koneksi internetmu dan coba lagi.",
    engineErrorMessage:
      "Permainan belum bisa dimuat. Silakan muat ulang halaman ini.",
    unsupportedTitle: "Peramban tidak didukung",
    unsupportedMessage:
      "Perambanmu belum mendukung grafis permainan ini. Kamu tetap bisa melihat detail acara dan mengisi RSVP.",
    retryCta: "Coba lagi",
    reloadCta: "Muat ulang",
    goToRsvpCta: "Buka RSVP",
    stageHeading: "{{pov}} — Bab {{number}}",
    switchPovCta: "Ganti tokoh",
    ourMemories: "Kenangan",
    rsvp: "RSVP",
    interact: "Interaksi",
    noInteraction: "Belum ada interaksi",
    dpadLabel: "Kontrol gerak"
  }
} satisfies Translation;
