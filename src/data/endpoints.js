export const CATEGORIES = [
  { id: 'All', name: 'Semua', color: '#ef4444', soft: 'rgba(239,68,68,0.15)', icon: 'grid' },
  { id: 'Tools', name: 'Tools', color: '#f97316', soft: 'rgba(249,115,22,0.15)', icon: 'wrench' },
  { id: 'AI', name: 'AI', color: '#ef4444', soft: 'rgba(239,68,68,0.15)', icon: 'bot' },
  { id: 'Downloader', name: 'Downloader', color: '#a855f7', soft: 'rgba(168,85,247,0.15)', icon: 'download' },
  { id: 'Stream', name: 'Stream', color: '#ec4899', soft: 'rgba(236,72,153,0.15)', icon: 'play' },
  { id: 'Canvas', name: 'Canvas', color: '#10b981', soft: 'rgba(16,185,129,0.15)', icon: 'palette' },
  { id: 'Random', name: 'Random', color: '#eab308', soft: 'rgba(234,179,8,0.15)', icon: 'shuffle' }
];

export const STREAM_SUBSOURCES = [
  { id: 'all', name: 'Semua Stream', provider: 'Anime + Donghua' },
  { id: 'anime', name: 'Anime', provider: 'Otakudesu' },
  { id: 'donghua', name: 'Donghua', provider: 'Donghive' }
];

export const ENDPOINTS = [
  { id:'dev-json', category:'Tools', method:'GET', name:'JSON Formatter & Validator', path:'/api/dev/json', description:'Format, minify, validate, dan analisis ukuran serta struktur JSON.', params:[{name:'json',type:'string',required:true,defaultValue:'{"name":"SnyderAPI","version":2}',helper:'JSON mentah yang ingin diproses.'},{name:'action',type:'string',required:false,defaultValue:'format',options:['format','minify','validate','analyze'],helper:'Pilih format, minify, validate, atau analyze.'}] },
  { id:'dev-jwt', category:'Tools', method:'GET', name:'JWT Decoder', path:'/api/dev/jwt', description:'Decode header dan payload JWT serta membaca klaim waktu. Tidak memverifikasi signature.', params:[{name:'token',type:'string',required:true,defaultValue:'',helper:'Gunakan token dummy untuk testing; jangan kirim token aktif atau rahasia.'}] },
  { id:'dev-url', category:'Tools', method:'GET', name:'URL Parser', path:'/api/dev/url', description:'Memecah URL menjadi protocol, hostname, port, path, hash, dan query parameter.', params:[{name:'url',type:'url',required:true,defaultValue:'https://example.com/search?q=snyder&page=2',helper:'URL HTTP atau HTTPS yang ingin diurai.'}] },
  { id:'dev-dns', category:'Tools', method:'GET', name:'DNS Lookup', path:'/api/dev/dns', description:'Mencari record DNS domain melalui Cloudflare DNS-over-HTTPS.', params:[{name:'domain',type:'string',required:true,defaultValue:'example.com',helper:'Nama domain tanpa protocol.'},{name:'type',type:'string',required:false,defaultValue:'A',options:['A','AAAA','MX','TXT','NS','CNAME'],helper:'Jenis record DNS.'}] },
  { id:'dev-color', category:'Tools', method:'GET', name:'Color Converter', path:'/api/dev/color', description:'Mengonversi warna HEX menjadi nilai RGB dan HSL.', params:[{name:'color',type:'string',required:true,defaultValue:'#EF4444',helper:'Warna HEX 3 atau 6 digit.'}] },
  {
    id: 'status-health',
    category: 'Tools',
    method: 'GET',
    name: 'System Health & Uptime',
    path: '/api/status',
    description: 'Menampilkan status operasional layanan, versi API, waktu aktif, dan timestamp server secara real-time.',
    params: []
  },
  {
    id: 'tools-utility',
    category: 'Tools',
    method: 'GET',
    name: 'Developer Utilities (Hash, Base64, IP, UUID)',
    path: '/api/tools',
    description: 'Kumpulan utilitas pemrosesan data untuk hashing SHA-256 dan MD5, encoding Base64, deteksi alamat IP, serta pembuatan UUID v4.',
    params: [
      {
        name: 'action',
        type: 'string',
        required: true,
        defaultValue: 'sha256',
        options: ['sha256', 'md5', 'base64', 'ip', 'uuid'],
        helper: 'Pilih jenis utilitas yang dijalankan: sha256, md5, base64, ip, atau uuid.'
      },
      {
        name: 'text',
        type: 'string',
        required: false,
        defaultValue: 'SnyderAPI',
        helper: 'Teks masukan untuk diproses pada mode sha256, md5, dan base64.'
      }
    ]
  },
  {
    id: 'ai-chat',
    category: 'AI',
    method: 'GET',
    name: 'SnyderAI Chat',
    path: '/api/chat',
    description: 'Layanan pemrosesan teks berbasis AI untuk menjawab pertanyaan atau merespons instruksi secara langsung.',
    params: [
      {
        name: 'text',
        type: 'string',
        required: true,
        defaultValue: 'Halo SnyderAI!',
        helper: 'Teks pertanyaan atau prompt yang dikirimkan ke sistem.'
      }
    ]
  },
  {
    id: 'ai-music',
    category: 'AI',
    method: 'GET',
    name: 'AI Music Generator',
    path: '/api/music',
    description: 'Menghasilkan metadata dan informasi komposisi musik AI berdasarkan judul serta genre yang ditentukan.',
    params: [
      {
        name: 'title',
        type: 'string',
        required: true,
        defaultValue: 'Neon Horizon',
        helper: 'Judul atau tema utama komposisi musik.'
      },
      {
        name: 'style',
        type: 'string',
        required: false,
        defaultValue: 'Synthwave',
        helper: 'Gaya atau genre musik (misalnya: Synthwave, Lo-fi, Cinematic).'
      }
    ]
  },
  {
    id: 'downloader-tiktok',
    category: 'Downloader',
    method: 'GET',
    name: 'TikTok Downloader',
    path: '/api/downloader/tiktok',
    description: 'Mengambil video, slideshow, dan audio dari tautan TikTok publik lewat beberapa provider dengan retry dan fallback otomatis (TikWM, Cobalt).',
    params: [
      {
        name: 'url',
        type: 'url',
        required: true,
        defaultValue: 'https://www.tiktok.com/@username/video/1234567890123456789',
        helper: 'Hanya menerima URL video atau konten TikTok publik, termasuk tautan pendek TikTok.'
      },
      {
        name: 'type',
        type: 'string',
        required: false,
        defaultValue: 'auto',
        options: ['auto', 'video', 'audio'],
        helper: 'Filter jenis berkas: auto, video, atau audio.'
      }
    ]
  },
  {
    id: 'downloader-instagram',
    category: 'Downloader',
    method: 'GET',
    name: 'Instagram Reels Downloader',
    path: '/api/downloader/instagram',
    description: 'Mengambil media Reel, Post, dan carousel Instagram publik lewat beberapa provider dengan fallback otomatis (Cobalt, EasyDown, embed publik).',
    params: [
      {
        name: 'url',
        type: 'url',
        required: true,
        defaultValue: 'https://www.instagram.com/reel/SHORTCODE/',
        helper: 'Hanya menerima URL Instagram publik dengan format /reel/, /reels/, /p/, atau /tv/.'
      },
      {
        name: 'type',
        type: 'string',
        required: false,
        defaultValue: 'auto',
        options: ['auto', 'video', 'image'],
        helper: 'Filter media yang dikembalikan: auto, video, atau image.'
      }
    ]
  },
  // =========================================================================
  // STREAM — ANIME (Otakudesu)
  // =========================================================================
  {
    id: 'stream-anime-home',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Home (Otakudesu)',
    path: '/api/stream/anime/home',
    description: 'Mengambil daftar anime ongoing dan completed terbaru dari halaman utama Otakudesu.',
    params: []
  },
  {
    id: 'stream-anime-schedule',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Jadwal Rilis',
    path: '/api/stream/anime/schedule',
    description: 'Menampilkan jadwal rilis anime mingguan berdasarkan hari tayang.',
    params: []
  },
  {
    id: 'stream-anime-list',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime All List (A-Z)',
    path: '/api/stream/anime/list',
    description: 'Mengambil seluruh daftar judul anime di Otakudesu yang dikelompokkan berdasarkan huruf awal (A-Z).',
    params: []
  },
  {
    id: 'stream-anime-genres',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Genre List',
    path: '/api/stream/anime/genres',
    description: 'Menampilkan seluruh daftar genre beserta genreId yang tersedia di Otakudesu.',
    params: []
  },
  {
    id: 'stream-anime-ongoing',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Ongoing',
    path: '/api/stream/anime/ongoing',
    description: 'Mengambil daftar anime yang sedang tayang (ongoing) lengkap dengan metadata pagination.',
    params: [
      {
        name: 'page',
        type: 'number',
        required: false,
        defaultValue: '1',
        helper: 'Nomor halaman daftar anime ongoing (default: 1).'
      }
    ]
  },
  {
    id: 'stream-anime-completed',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Completed',
    path: '/api/stream/anime/completed',
    description: 'Mengambil daftar anime yang sudah tamat (completed) lengkap dengan skor dan pagination.',
    params: [
      {
        name: 'page',
        type: 'number',
        required: false,
        defaultValue: '1',
        helper: 'Nomor halaman daftar anime completed (default: 1).'
      }
    ]
  },
  {
    id: 'stream-anime-search',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Search',
    path: '/api/stream/anime/search',
    description: 'Mencari anime di Otakudesu berdasarkan kata kunci judul.',
    params: [
      {
        name: 'q',
        type: 'string',
        required: true,
        defaultValue: 'one piece',
        helper: 'Kata kunci judul anime yang ingin dicari.'
      }
    ]
  },
  {
    id: 'stream-anime-by-genre',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime by Genre',
    path: '/api/stream/anime/genre',
    description: 'Mengambil daftar anime berdasarkan slug genreId tertentu.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: 'action',
        helper: 'Slug genreId dari endpoint /api/stream/anime/genres (contoh: action, fantasy, romance).'
      },
      {
        name: 'page',
        type: 'number',
        required: false,
        defaultValue: '1',
        helper: 'Nomor halaman hasil filter genre (default: 1).'
      }
    ]
  },
  {
    id: 'stream-anime-detail',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Detail',
    path: '/api/stream/anime/detail',
    description: 'Mengambil informasi lengkap anime (sinopsis, skor, studio, genre, batch, dan daftar episode) berdasarkan animeId.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: '1piece-sub-indo',
        helper: 'Slug animeId dari hasil home, search, ongoing, atau completed.'
      }
    ]
  },
  {
    id: 'stream-anime-episode',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Episode Detail & Stream',
    path: '/api/stream/anime/episode',
    description: 'Mengambil link streaming default, daftar mirror serverId per resolusi, serta link download episode.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: '',
        helper: 'Slug episodeId yang didapat dari endpoint /api/stream/anime/detail.'
      }
    ]
  },
  {
    id: 'stream-anime-server',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Video Server Resolver',
    path: '/api/stream/anime/server',
    description: 'Mengonversi token serverId dari endpoint episode menjadi URL iframe pemutar video.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: '',
        helper: 'Token serverId dari daftar mirror server di /api/stream/anime/episode.'
      }
    ]
  },
  {
    id: 'stream-anime-batch',
    category: 'Stream',
    subSource: 'anime',
    method: 'GET',
    name: 'Anime Batch Download',
    path: '/api/stream/anime/batch',
    description: 'Mengambil daftar link download paket batch per resolusi berdasarkan batchId.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: '',
        helper: 'Slug batchId dari properti batch pada /api/stream/anime/detail.'
      }
    ]
  },
  // =========================================================================
  // STREAM — DONGHUA (Donghive)
  // =========================================================================
  {
    id: 'stream-donghua-home',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Home (Donghive)',
    path: '/api/stream/donghua/home',
    description: 'Mengambil daftar donghua ongoing dan completed terbaru dari halaman utama Donghive.',
    params: []
  },
  {
    id: 'stream-donghua-ongoing',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Ongoing',
    path: '/api/stream/donghua/ongoing',
    description: 'Mengambil daftar donghua yang sedang tayang (ongoing) dari Donghive beserta pagination.',
    params: [
      {
        name: 'page',
        type: 'number',
        required: false,
        defaultValue: '1',
        helper: 'Nomor halaman daftar donghua ongoing (default: 1).'
      }
    ]
  },
  {
    id: 'stream-donghua-completed',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Completed',
    path: '/api/stream/donghua/completed',
    description: 'Mengambil daftar donghua yang sudah tamat (completed) dari Donghive beserta skor dan pagination.',
    params: [
      {
        name: 'page',
        type: 'number',
        required: false,
        defaultValue: '1',
        helper: 'Nomor halaman daftar donghua completed (default: 1).'
      }
    ]
  },
  {
    id: 'stream-donghua-schedule',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Jadwal Rilis',
    path: '/api/stream/donghua/schedule',
    description: 'Menampilkan jadwal rilis donghua mingguan berdasarkan hari tayang di Donghive.',
    params: []
  },
  {
    id: 'stream-donghua-search',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Search',
    path: '/api/stream/donghua/search',
    description: 'Mencari serial donghua di Donghive berdasarkan kata kunci judul.',
    params: [
      {
        name: 'q',
        type: 'string',
        required: true,
        defaultValue: 'renegade immortal',
        helper: 'Kata kunci judul donghua yang ingin dicari.'
      },
      {
        name: 'page',
        type: 'number',
        required: false,
        defaultValue: '1',
        helper: 'Nomor halaman hasil pencarian (default: 1).'
      }
    ]
  },
  {
    id: 'stream-donghua-detail',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Detail',
    path: '/api/stream/donghua/detail',
    description: 'Mengambil informasi lengkap donghua (sinopsis, rating, studio, network, genre, dan daftar episode) berdasarkan slug.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: 'renegade-immortal',
        helper: 'Slug serial donghua dari hasil home, search, ongoing, atau completed.'
      }
    ]
  },
  {
    id: 'stream-donghua-episode',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Episode Detail & Stream',
    path: '/api/stream/donghua/episode',
    description: 'Mengambil URL embed streaming default, daftar mirror serverId, dan link download episode donghua.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: 'renegade-immortal-episode-171-subtitle-indonesia',
        helper: 'Slug episodeId yang didapat dari endpoint /api/stream/donghua/detail.'
      }
    ]
  },
  {
    id: 'stream-donghua-server',
    category: 'Stream',
    subSource: 'donghua',
    method: 'GET',
    name: 'Donghua Video Server Resolver',
    path: '/api/stream/donghua/server',
    description: 'Mengonversi token serverId dari mirror episode donghua menjadi URL iframe pemutar video.',
    params: [
      {
        name: 'id',
        type: 'string',
        required: true,
        defaultValue: '',
        helper: 'Token serverId dari daftar mirror server di /api/stream/donghua/episode.'
      }
    ]
  },
  {
    id: 'canvas-banner',
    category: 'Canvas',
    method: 'GET',
    name: 'Banner Card Generator',
    path: '/api/canvas',
    description: 'Menghasilkan konfigurasi kartu banner berukuran 1200x630 dengan berbagai pilihan tema warna.',
    params: [
      {
        name: 'text',
        type: 'string',
        required: true,
        defaultValue: 'SnyderAPI',
        helper: 'Teks utama yang ditampilkan pada kartu banner.'
      },
      {
        name: 'theme',
        type: 'string',
        required: false,
        defaultValue: 'crimson',
        options: ['crimson', 'obsidian', 'neon', 'minimal'],
        helper: 'Pilihan skema warna banner.'
      }
    ]
  },
  {
    id: 'random-hex',
    category: 'Random',
    method: 'GET',
    name: 'Secure Random Hex Token',
    path: '/api/random',
    description: 'Menghasilkan string heksadesimal acak secara kriptografis dengan panjang karakter antara 4 hingga 128.',
    params: [
      {
        name: 'length',
        type: 'number',
        required: false,
        defaultValue: '24',
        helper: 'Jumlah karakter hex yang dihasilkan (minimal 4, maksimal 128).'
      }
    ]
  }
];
