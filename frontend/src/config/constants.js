function resolveApiBaseUrl() {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }

  const { hostname, origin } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  if (isLocal) {
    return 'http://localhost:8080/api';
  }

  return `${origin}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl();

export const STORAGE_KEYS = {
  TOKEN: 'kainea_token',
  USER: 'kainea_user',
  CART: 'kainea_cart',
  VOUCHER: 'kainea_voucher',
  WISHLIST: 'kainea_wishlist',
  LANG: 'kainea_lang',
  COOKIES: 'kainea_cookie_consent',
};

export function formatIDR(amount) {
  const numeric = Number(amount || 0);
  return `Rp ${numeric.toLocaleString('id-ID')}`;
}

export function formatDateID(dateStr, lang = 'id') {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeID(str, lang = 'id') {
  if (!str) return '-';
  const d = new Date(str.includes('T') ? str : `${str.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleString(lang === 'en' ? 'en-GB' : 'id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Ensures image paths stored in DB as `assets/images/...` resolve from root `/assets/images/...`
 * even when browsing nested SPA routes such as `/product/helong-bustier-gown`.
 */
export function resolveAssetUrl(src) {
  if (!src) return '/assets/images/models/1.jpg';
  if (
    src.startsWith('data:') ||
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('/')
  ) {
    return src;
  }
  return `/${src}`;
}

export const FALLBACK_CATEGORIES = [
  {
    id: 1,
    name: 'Women',
    slug: 'women',
    pillarTitle: 'The Makers',
    description: 'Busana siap pakai wanita dari tenun ikat dan songket kepulauan.',
    imageUrl: 'assets/images/4.jpeg',
  },
  {
    id: 2,
    name: 'Men',
    slug: 'men',
    pillarTitle: 'The Keepers',
    description: 'Koleksi busana pria berstruktur tegas dengan panel tenun autentik.',
    imageUrl: 'assets/images/3.jpeg',
  },
  {
    id: 3,
    name: 'Accessories',
    slug: 'accessories',
    pillarTitle: 'The Storytellers',
    description: 'Tas kriya kulit, selendang, dan perhiasan etnik Nusantara.',
    imageUrl: 'assets/images/1.jpg',
  },
];

export const FALLBACK_PRODUCTS = [
  {
    id: 1,
    category: 'Women',
    categorySlug: 'women',
    sku: 'KNA-WMN-001',
    name: 'Helong Bustier Gown',
    slug: 'helong-bustier-gown',
    originRegion: 'Kupang (Helong), NTT',
    weavingType: 'Tenun Ikat Helong',
    material: 'Tenun Katun Pintal Tangan & Organza Sutra',
    price: 1850000,
    stock: 8,
    sizes: ['S', 'M', 'L'],
    image: 'assets/images/models/1.jpg',
    gallery: ['assets/images/models/1.jpg', 'assets/images/models/2.jpg'],
    description: 'Gaun bustier tenun hijau lumut khas suku Helong berpadu lengan organza sutra.',
    careInstructions: 'Dry clean atau cuci tangan lembut menggunakan lerak.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 2,
    category: 'Women',
    categorySlug: 'women',
    sku: 'KNA-WMN-002',
    name: 'Lamaholot Open-Back Set',
    slug: 'lamaholot-open-back-set',
    originRegion: 'Flores Timur, NTT',
    weavingType: 'Tenun Kwatek Lamaholot',
    material: 'Katun Tenun Pewarna Alam & Payet Mutiara',
    price: 1650000,
    stock: 6,
    sizes: ['S', 'M', 'L'],
    image: 'assets/images/models/3.jpg',
    gallery: ['assets/images/models/3.jpg'],
    description: 'Setelan atasan tenun punggung terbuka dan celana kulot berhias payet mutiara.',
    careInstructions: 'Cuci tangan terpisah dengan air dingin.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 3,
    category: 'Women',
    categorySlug: 'women',
    sku: 'KNA-WMN-003',
    name: 'Timor Lorosae Beaded Dress',
    slug: 'timor-lorosae-beaded-dress',
    originRegion: 'Timor Tengah Selatan, NTT',
    weavingType: "Tenun Lotis & Sot'is",
    material: 'Tenun Katun Mercerized & Tulle Bordir',
    price: 2100000,
    stock: 5,
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/models/4.jpg',
    gallery: ['assets/images/models/4.jpg'],
    description: 'Gaun midi tenun motif geometris Timor dengan kerah renda transparan.',
    careInstructions: 'Disarankan dry clean khusus busana berpayet.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 4,
    category: 'Women',
    categorySlug: 'women',
    sku: 'KNA-WMN-004',
    name: 'Alor Asymmetric Mandarin Blazer',
    slug: 'alor-asymmetric-mandarin-blazer',
    originRegion: 'Kepulauan Alor-Pantar, NTT',
    weavingType: 'Tenun Ikat Pantar',
    material: '100% Katun Tenun Tebal Berlapis Furing',
    price: 1950000,
    stock: 7,
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/models/5.jpg',
    gallery: ['assets/images/models/5.jpg'],
    description: 'Blazer formal berkerah tegak dengan potongan asimetris tegas.',
    careInstructions: 'Dry clean saja agar struktur bahu tetap presisi.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 5,
    category: 'Women',
    categorySlug: 'women',
    sku: 'KNA-WMN-005',
    name: 'Sikka Ikat Draped Vest',
    slug: 'sikka-ikat-draped-vest',
    originRegion: 'Maumere (Sikka), NTT',
    weavingType: 'Tenun Ikat Sikka Pewarna Alam',
    material: 'Benang Katun Indigofera & Akar Mengkudu',
    price: 1250000,
    stock: 12,
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/models/11.jpg',
    gallery: ['assets/images/models/11.jpg'],
    description: 'Outer rompi tanpa lengan dari tenun pewarna alam indigo.',
    careInstructions: 'Cuci tangan lembut dengan lerak.',
    isFeatured: false,
    status: 'active',
  },
  {
    id: 6,
    category: 'Women',
    categorySlug: 'women',
    sku: 'KNA-WMN-006',
    name: 'Ende Songket Corset Ensemble',
    slug: 'ende-songket-corset-ensemble',
    originRegion: 'Ende-Lio, NTT',
    weavingType: 'Tenun Songket Lio',
    material: 'Katun Tenun Blush & Celana Tenun Rumbai',
    price: 2250000,
    stock: 4,
    sizes: ['S', 'M', 'L'],
    image: 'assets/images/models/12.jpg',
    gallery: ['assets/images/models/12.jpg'],
    description: 'Setelan korset struktural dan bolero lengan balon berpadu celana rumbai.',
    careInstructions: 'Dry clean profesional.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 7,
    category: 'Women',
    categorySlug: 'women',
    sku: 'KNA-WMN-007',
    name: 'Buna Magenta Pearl Tunic',
    slug: 'buna-magenta-pearl-tunic',
    originRegion: 'Insana (Timor), NTT',
    weavingType: 'Tenun Buna Tradisional',
    material: 'Tenun Buna & Tulle Bertabur Mutiara',
    price: 1750000,
    stock: 9,
    sizes: ['S', 'M', 'L'],
    image: 'assets/images/models/14.jpg',
    gallery: ['assets/images/models/14.jpg', 'assets/images/models/15.jpg'],
    description: 'Tunik A-line tenun Buna magenta dengan lengan tulle berhias mutiara.',
    careInstructions: 'Cuci kering atau cuci tangan perlahan.',
    isFeatured: false,
    status: 'active',
  },
  {
    id: 8,
    category: 'Men',
    categorySlug: 'men',
    sku: 'KNA-MEN-001',
    name: 'Rote Laced-Back Tenun Bolero',
    slug: 'rote-laced-back-tenun-bolero',
    originRegion: 'Rote Ndao, NTT',
    weavingType: 'Tenun Ikat Rote',
    material: 'Katun Tenun Motif Daun Lontar',
    price: 1600000,
    stock: 8,
    sizes: ['M', 'L', 'XL'],
    image: 'assets/images/models/6.jpg',
    gallery: ['assets/images/models/6.jpg'],
    description: 'Jaket cropped pria dengan detail ikatan pita katun di punggung.',
    careInstructions: 'Dry clean atau cuci tangan lembut.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 9,
    category: 'Men',
    categorySlug: 'men',
    sku: 'KNA-MEN-002',
    name: 'Humba Pahikung Cropped Jacket',
    slug: 'humba-pahikung-cropped-jacket',
    originRegion: 'Sumba Timur, NTT',
    weavingType: 'Tenun Pahikung (Songket Sumba)',
    material: 'Katun Tenun Timbul Hijau Zamrud',
    price: 1890000,
    stock: 6,
    sizes: ['M', 'L', 'XL'],
    image: 'assets/images/models/7.jpg',
    gallery: ['assets/images/models/7.jpg'],
    description: 'Jaket kerah tinggi dengan motif burung megah tenun Pahikung Sumba.',
    careInstructions: 'Dry clean disarankan.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 10,
    category: 'Men',
    categorySlug: 'men',
    sku: 'KNA-MEN-003',
    name: 'Sabu Raijua Indigo Overcoat',
    slug: 'sabu-raijua-indigo-overcoat',
    originRegion: 'Sabu Raijua, NTT',
    weavingType: 'Tenun Higi Huri Sabu',
    material: 'Kanvas Katun Indigo & Panel Tenun Asli',
    price: 2350000,
    stock: 4,
    sizes: ['M', 'L', 'XL'],
    image: 'assets/images/models/8.jpg',
    gallery: ['assets/images/models/8.jpg'],
    description: 'Mantel panjang modern pria memadukan biru nila dan panel tenun Sabu.',
    careInstructions: 'Dry clean saja.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 11,
    category: 'Men',
    categorySlug: 'men',
    sku: 'KNA-MEN-004',
    name: 'Moat Sikka Draped Wrap Trousers',
    slug: 'moat-sikka-draped-wrap-trousers',
    originRegion: 'Sikka, NTT',
    weavingType: 'Tenun Lipa Sikka',
    material: 'Wool-Blend Tailored & Panel Tenun Asli',
    price: 1350000,
    stock: 10,
    sizes: ['S', 'M', 'L', 'XL'],
    image: 'assets/images/models/9.jpg',
    gallery: ['assets/images/models/9.jpg'],
    description: 'Celana panjang tailored lurus dengan panel kain sarung tenun ikat marun.',
    careInstructions: 'Cuci kering atau cuci tangan dingin.',
    isFeatured: false,
    status: 'active',
  },
  {
    id: 12,
    category: 'Men',
    categorySlug: 'men',
    sku: 'KNA-MEN-005',
    name: 'Kambera Midnight Tenun Bomber',
    slug: 'kambera-midnight-tenun-bomber',
    originRegion: 'Sumba Timur, NTT',
    weavingType: 'Tenun Hinggi Kombu',
    material: 'Katun Quilted & Tenun Ikat Sumba',
    price: 1980000,
    stock: 7,
    sizes: ['M', 'L', 'XL'],
    image: 'assets/images/models/10.jpg',
    gallery: ['assets/images/models/10.jpg', 'assets/images/men/coo.jpg'],
    description: 'Jaket bomber modern biru malam bermotif figuratif leluhur Kambera.',
    careInstructions: 'Dry clean saja.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 13,
    category: 'Accessories',
    categorySlug: 'accessories',
    sku: 'KNA-ACC-001',
    name: 'Nusa Saddle Leather & Tenun Bag',
    slug: 'nusa-saddle-leather-tenun-bag',
    originRegion: 'Kupang & Flores, NTT',
    weavingType: 'Kriya Kulit & Furing Tenun',
    material: 'Full-Grain Cowhide Leather & Furing Tenun Ikat',
    price: 1150000,
    stock: 15,
    sizes: ['All Size'],
    image: 'assets/images/accessories/1.jpg',
    gallery: ['assets/images/accessories/1.jpg'],
    description: 'Tas selempang kulit sapi asli dengan interior berlapis kain tenun ikat.',
    careInstructions: 'Bersihkan permukaan kulit dengan kain lembap lembut.',
    isFeatured: true,
    status: 'active',
  },
  {
    id: 14,
    category: 'Accessories',
    categorySlug: 'accessories',
    sku: 'KNA-ACC-002',
    name: 'Lontar Heritage Choker & Scarf',
    slug: 'lontar-heritage-choker-scarf',
    originRegion: 'Timor & Rote, NTT',
    weavingType: 'Sulam Tangan & Perak Bakar',
    material: 'Katun Voile Sulam & Logam Etnik',
    price: 890000,
    stock: 14,
    sizes: ['All Size'],
    image: 'assets/images/models/13.jpg',
    gallery: ['assets/images/models/13.jpg'],
    description: 'Set aksesori kalung choker perak bakar dan selendang sulam flora.',
    careInstructions: 'Simpan di kotak kering kedap udara.',
    isFeatured: false,
    status: 'active',
  },
];
