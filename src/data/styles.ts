export interface StyleItem {
  slug: string;
  en: string;
  vi: string;
  aliases?: string[];
}

export interface StyleGroup {
  id: string;
  en: string;
  vi: string;
  items: StyleItem[];
}

export const STYLE_GROUPS: StyleGroup[] = [
  {
    id: 'art-design',
    en: 'Art & Design Styles',
    vi: 'Phong cách Thiết kế',
    items: [
      { slug: 'minimalist', en: 'Minimalist', vi: 'Tối giản' },
      { slug: 'streetwear', en: 'Streetwear', vi: 'Đường phố' },
      { slug: 'vintage-retro', en: 'Vintage / Retro (80s–90s)', vi: 'Cổ điển (80s–90s)', aliases: ['Vintage', 'Retro', 'Cổ điển'] },
      { slug: 'y2k', en: 'Y2K', vi: 'Hoài niệm Y2K' },
      { slug: 'bootleg-tee', en: 'Bootleg Tee', vi: 'Áo Bootleg', aliases: ['Bootleg'] },
      { slug: 'typography-slogan', en: 'Typography / Slogan Tee', vi: 'Chữ & Slogan', aliases: ['Typography', 'Slogan'] },
      { slug: 'line-art', en: 'Line Art', vi: 'Nét mảnh' },
      { slug: 'pop-art', en: 'Pop Art', vi: 'Pop Art' },
      { slug: 'grunge-darkwear', en: 'Grunge / Darkwear', vi: 'Phong cách tối màu', aliases: ['Grunge', 'Darkwear'] },
      { slug: 'cyberpunk-scifi', en: 'Cyberpunk / Sci-fi', vi: 'Tương lai / Sci-fi', aliases: ['Cyberpunk', 'Sci-fi', 'Tương lai'] },
      { slug: 'abstract', en: 'Abstract', vi: 'Trừu tượng' },
      { slug: 'surrealism', en: 'Surrealism', vi: 'Siêu thực' },
      { slug: 'doodle-sketch', en: 'Doodle / Sketch', vi: 'Vẽ tay phác thảo', aliases: ['Doodle', 'Sketch'] },
      { slug: 'collage-art', en: 'Collage Art', vi: 'Nghệ thuật cắt dán', aliases: ['Collage'] },
      { slug: 'pastel-aesthetic', en: 'Pastel / Aesthetic', vi: 'Màu pastel', aliases: ['Pastel', 'Aesthetic'] },
      { slug: 'graffiti-urban', en: 'Graffiti / Urban Art', vi: 'Graffiti', aliases: ['Graffiti'] },
      { slug: 'gothic', en: 'Gothic', vi: 'Gothic' },
      { slug: 'psychedelic', en: 'Psychedelic', vi: 'Psychedelic' },
    ],
  },
  {
    id: 'pop-culture',
    en: 'Pop Culture & Entertainment',
    vi: 'Văn hóa & Giải trí',
    items: [
      { slug: 'anime-manga', en: 'Anime / Manga', vi: 'Anime & Manga', aliases: ['Anime', 'Manga'] },
      { slug: 'fan-art', en: 'Fan Art', vi: 'Fan Art' },
      { slug: 'fandom', en: 'Fandom (K-Pop, US-UK, V-Pop)', vi: 'Thần tượng & Fandom', aliases: ['Fandom', 'K-Pop', 'US-UK', 'V-Pop'] },
      { slug: 'gaming-esports', en: 'Gaming / Esports', vi: 'Game thủ', aliases: ['Gaming', 'Esports'] },
      { slug: 'funny-meme', en: 'Funny / Meme', vi: 'Hài hước & Meme', aliases: ['Funny', 'Meme'] },
      { slug: 'chibi-kawaii-cute', en: 'Chibi / Kawaii / Cute', vi: 'Dễ thương / Chibi', aliases: ['Chibi', 'Kawaii', 'Cute', 'Dễ thương'] },
      { slug: 'movie-tv-series', en: 'Movie & TV Series', vi: 'Phim ảnh', aliases: ['Movie', 'TV Series'] },
      { slug: 'comic-superhero', en: 'Comic / Superhero', vi: 'Siêu anh hùng', aliases: ['Comic', 'Superhero'] },
      { slug: 'donghua-co-trang', en: 'Donghua / Cổ trang', vi: 'Cổ trang / Hoạt hình 3D', aliases: ['Donghua', 'Cổ trang'] },
      { slug: 'cartoon', en: 'Cartoon / Hoạt hình', vi: 'Hoạt hình', aliases: ['Cartoon'] },
    ],
  },
  {
    id: 'lifestyle-culture',
    en: 'Lifestyle, Hobbies & Culture',
    vi: 'Đời sống & Bản sắc',
    items: [
      { slug: 'countryside-nature', en: 'Countryside / Nature', vi: 'Thiên nhiên & Đồng quê', aliases: ['Countryside', 'Nature', 'Thiên nhiên'] },
      { slug: 'city-urban', en: 'City / Urban', vi: 'Thành thị & Kiến trúc', aliases: ['City', 'Urban'] },
      { slug: 'local-pride', en: 'Local Pride (Huế & Việt Nam)', vi: 'Bản sắc Huế / Văn hóa Việt', aliases: ['Local Pride', 'Huế', 'Hue', 'Việt Nam'] },
      { slug: 'pets', en: 'Pets (Cat / Dog)', vi: 'Thú cưng', aliases: ['Pets', 'Cat', 'Dog'] },
      { slug: 'food-drink', en: 'Food & Drink (Coffee / Tea)', vi: 'Ẩm thực & Cà phê', aliases: ['Food', 'Drink', 'Coffee', 'Tea'] },
      { slug: 'music', en: 'Music (Indie / Rock / Rap)', vi: 'Âm nhạc', aliases: ['Music', 'Indie', 'Rock', 'Rap'] },
      { slug: 'travel-camping', en: 'Travel & Camping', vi: 'Du lịch & Cắm trại', aliases: ['Travel', 'Camping'] },
      { slug: 'sport-gym', en: 'Sport & Gym', vi: 'Thể thao', aliases: ['Sport', 'Gym'] },
      { slug: 'horoscope-tarot', en: 'Horoscope & Tarot', vi: 'Cung hoàng đạo & Tarot', aliases: ['Horoscope', 'Tarot'] },
      { slug: 'motivational-quotes', en: 'Motivational Quotes', vi: 'Câu nói truyền cảm hứng', aliases: ['Quotes', 'Motivational'] },
      { slug: 'career-office-it', en: 'Career / Office / IT', vi: 'Nghề nghiệp / Dân văn phòng', aliases: ['Career', 'Office', 'IT'] },
      { slug: 'tattoo-style', en: 'Tattoo Style', vi: 'Phong cách hình xăm', aliases: ['Tattoo'] },
    ],
  },
  {
    id: 'audience-occasions',
    en: 'Audience & Occasions',
    vi: 'Đối tượng & Dịp tặng',
    items: [
      { slug: 'boys-men', en: 'Boys / Men', vi: 'Nam', aliases: ['Boys', 'Men'] },
      { slug: 'girls-women', en: 'Girls / Women', vi: 'Nữ', aliases: ['Girls', 'Women'] },
      { slug: 'unisex', en: 'Unisex', vi: 'Unisex (Phi giới tính)' },
      { slug: 'couple', en: 'Couple', vi: 'Áo đôi' },
      { slug: 'besties', en: 'Besties', vi: 'Hội bạn thân' },
      { slug: 'family', en: 'Family', vi: 'Gia đình' },
      { slug: 'team-group', en: 'Team / Group', vi: 'Đồng phục nhóm / CLB', aliases: ['Team', 'Group'] },
      { slug: 'custom-photo', en: 'Custom Photo', vi: 'In ảnh cá nhân', aliases: ['Custom Photo (In ảnh thật)', 'In ảnh thật'] },
      { slug: 'gift-birthday', en: 'Gift / Birthday', vi: 'Quà tặng sinh nhật', aliases: ['Gift', 'Birthday'] },
    ],
  },
];

export const ALL_STYLES: StyleItem[] = STYLE_GROUPS.flatMap((g) => g.items);

export function normalizeSlug(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const lookupMap = new Map<string, StyleItem>();
for (const item of ALL_STYLES) {
  lookupMap.set(item.slug, item);
  lookupMap.set(normalizeSlug(item.en), item);
  lookupMap.set(normalizeSlug(item.vi), item);
  if (item.aliases) {
    for (const alias of item.aliases) {
      lookupMap.set(normalizeSlug(alias), item);
    }
  }
}

export function findStyleMeta(raw: string): StyleItem | undefined {
  return lookupMap.get(normalizeSlug(raw));
}

export function getStyleSlug(raw: string): string {
  const found = findStyleMeta(raw);
  return found ? found.slug : normalizeSlug(raw);
}

export function getCategoryCounts(
  images: Array<{ categories?: string[]; category?: string }>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const img of images) {
    const cats = img.categories ?? (img.category ? [img.category] : []);
    const uniqueSlugs = new Set(cats.map((c) => getStyleSlug(c)));
    for (const slug of uniqueSlugs) {
      counts[slug] = (counts[slug] || 0) + 1;
    }
  }
  return counts;
}
