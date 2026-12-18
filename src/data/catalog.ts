export type ProductCategory =
  | 'Single Origin'
  | 'Subscription'
  | 'Tea & Botanicals'
  | 'Living & Objects';

export interface Product {
  id: string;
  title: string;
  priceInr: number;
  category: ProductCategory;
  imageUrl: string;
  stockQuantity: number;
  description: string;
  origin: string;
  tastingNotes: string;
  weight: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export const VALIDATION_RULES = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  phonePattern: /^[6-9][0-9]{9}$/,
  pincodePattern: /^[1-9][0-9]{5}$/,
  limits: {
    fullNameMin: 2,
    fullNameMax: 100,
    emailMax: 160,
    neighbourhoodMin: 2,
    neighbourhoodMax: 100,
    notesMax: 280,
    flatHouseNoMax: 120,
    streetAreaMax: 160,
    cityMax: 80,
    stateMax: 80,
    upiIdMax: 100,
    labelTitleMax: 80,
    roastNameMax: 60,
    svgContentMax: 250000,
  },
} as const;

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

export const STARTER_PRODUCTS: Product[] = [
  {
    id: 'malabar_reserve_250',
    title: 'Chikmagalur Monsooned Malabar',
    priceInr: 799,
    category: 'Single Origin',
    imageUrl: '/src/assets/images/product_malabar_coffee_1797602750032.jpg',
    stockQuantity: 18,
    description:
      'Sun-cured in coastal winds and roasted gently in small drums for low acidity, velvety body, and lingering cocoa warmth.',
    origin: 'Chikmagalur, Karnataka',
    tastingNotes: 'Roasted hazelnut · Dark cacao · Clove spice',
    weight: '250 g Whole Bean',
  },
  {
    id: 'roastery_subscription_monthly',
    title: 'Neighbourhood Roastery Subscription',
    priceInr: 1499,
    category: 'Subscription',
    imageUrl: '/src/assets/images/hero_roastery_morning_1797602749120.jpg',
    stockQuantity: 24,
    description:
      'Two 250 g seasonal micro-lots roasted every Tuesday morning and dispatched across India within twelve hours of cooling.',
    origin: 'Indiranagar Roastery, Bengaluru',
    tastingNotes: 'Rotating single estates · Customised grind',
    weight: '2 × 250 g Monthly',
  },
  {
    id: 'khadi_linen_overshirt',
    title: 'Handwoven Khadi Linen Overshirt',
    priceInr: 3499,
    category: 'Living & Objects',
    imageUrl: '/src/assets/images/product_khadi_shirt_1797602749687.jpg',
    stockQuantity: 7,
    description:
      'Unbleached organic cotton-linen spun and loomed by weaver cooperatives in Bhujodi, tailored in a relaxed studio silhouette.',
    origin: 'Kutch, Gujarat',
    tastingNotes: 'Natural oatmeal · Corozo buttons · Breathable weave',
    weight: 'Unisex M / L',
  },
  {
    id: 'assam_first_flush_tea',
    title: 'Organic Assam First Flush Tea',
    priceInr: 1249,
    category: 'Tea & Botanicals',
    imageUrl: '/src/assets/images/product_assam_tea_1797602749818.jpg',
    stockQuantity: 14,
    description:
      'Early spring Orthodox whole leaves packed in a matte steel and brushed brass airtight caddy to preserve delicate floral aromatics.',
    origin: 'Upper Brahmaputra Valley, Assam',
    tastingNotes: 'Spring blossom · Raw honey · Crisp malt',
    weight: '120 g Tin Caddy',
  },
  {
    id: 'brass_table_lamp',
    title: 'Minimalist Brushed Brass Table Lamp',
    priceInr: 12999,
    category: 'Living & Objects',
    imageUrl: '/src/assets/images/product_brass_lamp_1797602749228.jpg',
    stockQuantity: 3,
    description:
      'Spun solid brass shade balanced over a woven brass mesh plinth with braided linen cord and warm 2700K dimmable illumination.',
    origin: 'Moradabad & Bengaluru Studio',
    tastingNotes: 'Hand-brushed patina · Warm diffused glow',
    weight: '2.4 kg Solid Brass',
  },
  {
    id: 'terracotta_planter_dripper',
    title: 'Artisanal Terracotta Planter & Dripper',
    priceInr: 2199,
    category: 'Living & Objects',
    imageUrl: '/src/assets/images/product_terracotta_planter_1797602749088.jpg',
    stockQuantity: 11,
    description:
      'Unglazed breathable terracotta desk planter paired with a speckled stoneware V60 pour-over server thrown on a kick wheel.',
    origin: 'Pondicherry & Alwar',
    tastingNotes: 'Raw clay · Speckled stoneware · 2-piece set',
    weight: '1.1 kg Set',
  },
  {
    id: 'araku_valley_reserve',
    title: 'Araku Valley High-Grown Reserve',
    priceInr: 899,
    category: 'Single Origin',
    imageUrl: 'svg:araku',
    stockQuantity: 21,
    description:
      'Shade-grown organic arabica cultivated by tribal smallholders in the Eastern Ghats at 1,350 metres, bright and cleanly washed.',
    origin: 'Araku Valley, Andhra Pradesh',
    tastingNotes: 'Mandarin zest · Jaggery · Roasted almond',
    weight: '250 g Whole Bean',
  },
  {
    id: 'coorg_brass_scoop',
    title: 'Hand-Hammered Brass Dose Scoop',
    priceInr: 1099,
    category: 'Living & Objects',
    imageUrl: 'svg:scoop',
    stockQuantity: 16,
    description:
      'Calibrated 15 g solid brass bean scoop formed over an anvil and finished with beeswax for a quiet daily brewing ritual.',
    origin: 'Coorg Studio Workshop',
    tastingNotes: 'Calibrated 15 g measure · Unlacquered brass',
    weight: '140 g Solid Brass',
  },
];

export interface StarterSvgTemplate {
  id: string;
  name: string;
  roastName: string;
  svg: string;
}

export const STARTER_SVG_TEMPLATES: StarterSvgTemplate[] = [
  {
    id: 'malabar_arch_sleeve',
    name: 'Malabar Coastal Arch Sleeve',
    roastName: 'Chikmagalur Monsooned Malabar',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" width="360" height="480">
  <g id="paper-base" data-layer-name="Paper Canvas">
    <rect x="0" y="0" width="360" height="480" fill="#F4F0E8" />
    <rect x="18" y="18" width="324" height="444" fill="none" stroke="#121212" stroke-width="1.25" />
  </g>
  <g id="arch-motif" data-layer-name="Coastal Arch Motif">
    <path d="M90 220 A90 90 0 0 1 270 220 L270 310 L90 310 Z" fill="#E3DDD1" />
    <circle cx="180" cy="185" r="34" fill="#9A6B4C" />
  </g>
  <g id="botanical-stem" data-layer-name="Coffee Cherry Branch">
    <path d="M180 280 L180 198" stroke="#121212" stroke-width="1.5" fill="none" />
    <ellipse cx="163" cy="238" rx="14" ry="7" transform="rotate(-24 163 238)" fill="#2F3E34" />
    <ellipse cx="197" cy="224" rx="14" ry="7" transform="rotate(24 197 224)" fill="#2F3E34" />
  </g>
  <g id="roastery-header" data-layer-name="Roastery Wordmark">
    <text x="180" y="64" text-anchor="middle" font-family="Georgia, serif" font-size="14" letter-spacing="4" fill="#121212">KOVA ROASTERY</text>
    <line x1="110" y1="80" x2="250" y2="80" stroke="#121212" stroke-width="0.75" />
  </g>
  <g id="origin-typography" data-layer-name="Origin & Tasting Copy">
    <text x="180" y="362" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#121212">Monsooned Malabar</text>
    <text x="180" y="390" text-anchor="middle" font-family="sans-serif" font-size="11" letter-spacing="1.5" fill="#5C5346">CHIKMAGALUR · 1,200 M · WHOLE BEAN</text>
    <text x="180" y="424" text-anchor="middle" font-family="monospace" font-size="10" fill="#121212">ROAST LOT 04 · 250G NET</text>
  </g>
</svg>`,
  },
  {
    id: 'araku_terrace_sleeve',
    name: 'Araku Terrace Contour Label',
    roastName: 'Araku Valley Reserve',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" width="360" height="480">
  <g id="charcoal-card" data-layer-name="Charcoal Cardstock">
    <rect x="0" y="0" width="360" height="480" fill="#161615" />
    <rect x="20" y="20" width="320" height="440" fill="none" stroke="#D8D2C5" stroke-width="1" />
  </g>
  <g id="terrace-contours" data-layer-name="Eastern Ghats Contours">
    <path d="M40 245 Q120 190 180 225 T320 205" fill="none" stroke="#C59B6D" stroke-width="1.5" />
    <path d="M40 272 Q125 220 185 252 T320 232" fill="none" stroke="#8C7E6D" stroke-width="1.2" />
    <path d="M40 298 Q130 250 190 280 T320 260" fill="none" stroke="#5A5349" stroke-width="1" />
  </g>
  <g id="sun-disc" data-layer-name="Morning Sun Disc">
    <circle cx="255" cy="145" r="28" fill="#D5B895" />
  </g>
  <g id="brand-mark" data-layer-name="Header Mark">
    <text x="42" y="64" font-family="Georgia, serif" font-size="13" letter-spacing="3.5" fill="#F4F0E8">KOVA · BENGALURU</text>
  </g>
  <g id="lot-details" data-layer-name="Estate Copy">
    <text x="42" y="366" font-family="Georgia, serif" font-size="24" fill="#F4F0E8">Araku Valley</text>
    <text x="42" y="394" font-family="sans-serif" font-size="11" letter-spacing="1.2" fill="#C9C2B4">MANDARIN ZEST · JAGGERY · ALMOND</text>
    <text x="42" y="428" font-family="monospace" font-size="10" fill="#D5B895">WASHED ARABICA · 250G</text>
  </g>
</svg>`,
  },
  {
    id: 'nilgiri_botanical_emblem',
    name: 'Nilgiri Botanical Seal',
    roastName: 'Assam & Nilgiri Botanicals',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" width="360" height="480">
  <g id="linen-background" data-layer-name="Unbleached Linen Ground">
    <rect x="0" y="0" width="360" height="480" fill="#ECE8DF" />
  </g>
  <g id="seal-ring" data-layer-name="Outer Seal Ring">
    <circle cx="180" cy="200" r="102" fill="#FBFBFB" stroke="#121212" stroke-width="1.25" />
    <circle cx="180" cy="200" r="92" fill="none" stroke="#8C7E6D" stroke-width="0.75" stroke-dasharray="3 3" />
  </g>
  <g id="leaf-emblem" data-layer-name="Botanical Crest">
    <path d="M180 142 C205 168 205 218 180 248 C155 218 155 168 180 142 Z" fill="#3B4D3E" />
    <line x1="180" y1="152" x2="180" y2="256" stroke="#FBFBFB" stroke-width="1.2" />
  </g>
  <g id="seal-copy" data-layer-name="Botanical Typography">
    <text x="180" y="348" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#121212">Assam First Flush</text>
    <text x="180" y="376" text-anchor="middle" font-family="sans-serif" font-size="11" letter-spacing="1.4" fill="#5C5346">SPRING HARVEST · ORTHODOX WHOLE LEAF</text>
    <text x="180" y="416" text-anchor="middle" font-family="monospace" font-size="10" fill="#121212">UPPER BRAHMAPUTRA · 120G</text>
  </g>
</svg>`,
  },
];
