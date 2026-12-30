export interface StyleItem {
  slug: string;
  en: string;
  vi: string;
  aliases?: string[];
  keywords?: string[];
}

export interface StyleGroup {
  id: string;
  en: string;
  vi: string;
  short: string;
  shortEn: string;
  items: StyleItem[];
}

export const STYLE_GROUPS: StyleGroup[] = [
  {
    id: 'art-design',
    en: 'Design Styles',
    vi: 'Phong cách',
    short: 'Phong cách',
    shortEn: 'Styles',
    items: [
      {
        slug: 'minimalist',
        en: 'Minimalist',
        vi: 'Tối giản',
        aliases: ['Minimal', 'Basic'],
        keywords: ['tối giản', 'đơn giản', 'basic', 'minimalist', 'tinh tế', 'nhẹ nhàng', 'dễ phối đồ'],
      },
      {
        slug: 'streetwear',
        en: 'Streetwear',
        vi: 'Đường phố',
        aliases: ['Urban Streetwear'],
        keywords: ['đường phố', 'streetwear', 'hiphop', 'oversize', 'local brand', 'cá tính', 'ngầu', 'skate'],
      },
      {
        slug: 'vintage-retro',
        en: 'Vintage / Retro',
        vi: 'Cổ điển / Retro',
        aliases: ['Vintage / Retro (80s–90s)', 'Cổ điển (80s–90s)', 'Vintage', 'Retro', 'Cổ điển'],
        keywords: ['cổ điển', 'vintage', 'retro', '80s', '90s', 'hoài cổ', 'classic', 'old school'],
      },
      {
        slug: 'y2k',
        en: 'Y2K',
        vi: 'Y2K',
        aliases: ['Hoài niệm Y2K'],
        keywords: ['y2k', '2000s', 'hoài niệm', 'chrome', 'ngôi sao', 'trendy', 'gen z'],
      },
      {
        slug: 'bootleg-tee',
        en: 'Bootleg Tee',
        vi: 'Áo Bootleg',
        aliases: ['Bootleg', 'Rap Tee'],
        keywords: ['bootleg', 'rap tee', 'in ghép ảnh', 'cắt dán', 'collage', 'poster', 'người yêu', 'thần tượng'],
      },
      {
        slug: 'typography-slogan',
        en: 'Typography / Slogan',
        vi: 'Chữ & Slogan',
        aliases: ['Typography / Slogan Tee', 'Typography', 'Slogan'],
        keywords: ['chữ', 'slogan', 'typography', 'in chữ', 'text', 'câu nói', 'quote', 'thông điệp'],
      },
      {
        slug: 'line-art',
        en: 'Line Art',
        vi: 'Nét mảnh',
        aliases: ['One Line'],
        keywords: ['nét mảnh', 'line art', 'vẽ nét', 'tối giản', 'nghệ thuật nét', 'sketch'],
      },
      {
        slug: 'doodle-sketch',
        en: 'Doodle / Sketch',
        vi: 'Vẽ tay / Doodle',
        aliases: ['Vẽ tay phác thảo', 'Doodle', 'Sketch'],
        keywords: ['vẽ tay', 'doodle', 'phác thảo', 'sketch', 'ngộ nghĩnh', 'minh họa', 'illustration'],
      },
      {
        slug: 'pop-art',
        en: 'Pop Art',
        vi: 'Pop Art',
        aliases: ['Comic Pop'],
        keywords: ['pop art', 'màu nổi', 'năng động', 'truyện tranh', 'nghệ thuật đại chúng', 'rực rỡ'],
      },
      {
        slug: 'pastel-aesthetic',
        en: 'Pastel',
        vi: 'Pastel',
        aliases: ['Pastel / Aesthetic', 'Màu pastel', 'Aesthetic'],
        keywords: ['pastel', 'aesthetic', 'dịu mắt', 'màu nhẹ', 'hàn quốc', 'mộng mơ', 'xinh xắn'],
      },
      {
        slug: 'graffiti-urban',
        en: 'Graffiti',
        vi: 'Graffiti',
        aliases: ['Graffiti / Urban Art'],
        keywords: ['graffiti', 'phun sơn', 'đường phố', 'hiphop', 'urban', 'nghệ thuật đường phố'],
      },
      {
        slug: 'grunge-darkwear',
        en: 'Darkwear & Gothic',
        vi: 'Darkwear & Gothic',
        aliases: ['Grunge / Darkwear', 'Phong cách tối màu', 'Grunge', 'Darkwear', 'Gothic', 'Tối màu'],
        keywords: ['darkwear', 'gothic', 'grunge', 'tối màu', 'áo đen', 'ngầu', 'ma mị', 'rock', 'metal', 'đầu lâu'],
      },
      {
        slug: 'cyberpunk-scifi',
        en: 'Cyberpunk / Sci-fi',
        vi: 'Cyberpunk / Sci-fi',
        aliases: ['Tương lai / Sci-fi', 'Cyberpunk', 'Sci-fi', 'Tương lai'],
        keywords: ['cyberpunk', 'sci-fi', 'tương lai', 'neon', 'robot', 'vũ trụ', 'phi hành gia', 'công nghệ'],
      },
      {
        slug: 'japanese-art',
        en: 'Japanese / Ukiyo-e',
        vi: 'Nhật Bản / Ukiyo-e',
        aliases: ['Japanese Art', 'Japan', 'Ukiyo-e', 'Nhật Bản', 'Samurai'],
        keywords: ['nhật bản', 'ukiyo-e', 'sóng kanagawa', 'cá chép koi', 'samurai', 'oni', 'hoa anh đào', 'ramen', 'geisha'],
      },
      {
        slug: 'abstract',
        en: 'Abstract & Art',
        vi: 'Trừu tượng & Nghệ thuật',
        aliases: ['Abstract', 'Trừu tượng', 'Surrealism', 'Siêu thực', 'Psychedelic', 'Collage Art', 'Nghệ thuật cắt dán', 'Collage'],
        keywords: ['trừu tượng', 'siêu thực', 'nghệ thuật', 'abstract', 'surrealism', 'psychedelic', 'collage', 'cắt dán', 'tranh vẽ'],
      },
    ],
  },
  {
    id: 'pop-culture',
    en: 'Culture & Entertainment',
    vi: 'Văn hóa & Giải trí',
    short: 'Văn hóa',
    shortEn: 'Culture',
    items: [
      {
        slug: 'anime-manga',
        en: 'Anime / Manga',
        vi: 'Anime / Manga',
        aliases: ['Anime & Manga', 'Anime', 'Manga'],
        keywords: ['anime', 'manga', 'otaku', 'one piece', 'luffy', 'naruto', 'dragon ball', 'goku', 'jujutsu', 'nhật bản'],
      },
      {
        slug: 'fandom',
        en: 'Idol & Fandom',
        vi: 'Idol / K-Pop',
        aliases: ['Fandom (K-Pop, US-UK, V-Pop)', 'Thần tượng & Fandom', 'Fandom', 'K-Pop', 'US-UK', 'V-Pop', 'Thần tượng'],
        keywords: ['idol', 'fandom', 'kpop', 'k-pop', 'vpop', 'us-uk', 'thần tượng', 'concert', 'fanclub', 'ca sĩ'],
      },
      {
        slug: 'gaming-esports',
        en: 'Gaming',
        vi: 'Gaming',
        aliases: ['Gaming / Esports', 'Game thủ', 'Esports', 'Game'],
        keywords: ['game', 'gaming', 'esports', 'game thủ', 'liên quân', 'lmht', 'valorant', 'minecraft', 'playstation', 'pixel'],
      },
      {
        slug: 'funny-meme',
        en: 'Funny / Meme',
        vi: 'Hài hước / Meme',
        aliases: ['Hài hước & Meme', 'Funny', 'Meme', 'Hài hước'],
        keywords: ['meme', 'hài hước', 'vui nhộn', 'bựa', 'lầy lội', 'cà khịa', 'troll', 'cheems', 'mèo meme', 'độc lạ'],
      },
      {
        slug: 'chibi-kawaii-cute',
        en: 'Chibi / Cute',
        vi: 'Chibi / Cute',
        aliases: ['Chibi / Kawaii / Cute', 'Dễ thương / Chibi', 'Chibi', 'Kawaii', 'Cute', 'Dễ thương'],
        keywords: ['chibi', 'cute', 'kawaii', 'dễ thương', 'đáng yêu', 'ngọt ngào', 'xinh', 'capybara', 'gấu'],
      },
      {
        slug: 'movie-tv-series',
        en: 'Movies & TV',
        vi: 'Phim ảnh',
        aliases: ['Movie & TV Series', 'Movie', 'TV Series', 'Phim'],
        keywords: ['phim', 'movie', 'điện ảnh', 'series', 'netflix', 'hollywood', 'poster phim', 'nhân vật'],
      },
      {
        slug: 'comic-superhero',
        en: 'Superhero',
        vi: 'Siêu anh hùng',
        aliases: ['Comic / Superhero', 'Comic', 'Marvel', 'DC'],
        keywords: ['siêu anh hùng', 'superhero', 'marvel', 'dc', 'spiderman', 'batman', 'iron man', 'comic', 'truyện tranh'],
      },
      {
        slug: 'donghua-co-trang',
        en: 'Donghua / Ancient',
        vi: 'Cổ trang / 3D',
        aliases: ['Donghua / Cổ trang', 'Cổ trang / Hoạt hình 3D', 'Donghua', 'Cổ trang'],
        keywords: ['cổ trang', 'donghua', 'hoạt hình 3d', 'tiên hiệp', 'kiếm hiệp', 'trung hoa', 'rồng', 'phượng'],
      },
      {
        slug: 'cartoon',
        en: 'Cartoon',
        vi: 'Hoạt hình',
        aliases: ['Cartoon / Hoạt hình'],
        keywords: ['hoạt hình', 'cartoon', 'disney', 'tom jerry', 'doraemon', 'pokemon', 'tuổi thơ', 'shin'],
      },
      {
        slug: 'co-dai',
        en: 'Ancient & Historical',
        vi: 'Cổ đại',
        aliases: ['Ancient', 'Historical', 'Medieval', 'Trung cổ', 'Di tích', 'Lịch sử', 'Cổ đại / Trung cổ'],
        keywords: ['cổ đại', 'trung cổ', 'ký tự cổ', 'hoa văn cổ', 'công trình cổ', 'di tích', 'lịch sử', 'thần thoại', 'ai cập', 'hy lạp', 'la mã', 'viking', 'trống đồng', 'đông sơn', 'chạm khắc', 'ancient', 'historical', 'medieval', 'relics', 'monuments', 'mythology', 'hieroglyph'],
      },
      {
        slug: 'fan-art',
        en: 'Fan Art',
        vi: 'Fan art',
        aliases: ['Fanart', 'Fan-Art', 'Phác họa nhân vật'],
        keywords: ['fan art', 'fanart', 'phác họa', 'nhân vật nổi tiếng', 'hoạt hình trung quốc', 'hoạt hình tq', 'donghua', 'vẽ lại nhân vật', 'minh họa nhân vật', 'character art', 'tribute art', 'illustration'],
      },
      {
        slug: 'kham-pha-gia-tuong',
        en: 'Exploration & Fantasy',
        vi: 'Khám phá & Giả tưởng',
        aliases: ['Khám phá & giả tưởng', 'Fantasy', 'Exploration', 'Giả tưởng', 'Khám phá', 'Vũ trụ', 'Space & Fantasy'],
        keywords: ['khám phá', 'giả tưởng', 'vũ trụ', 'trí tưởng tượng', 'hy vọng', 'nhiệm màu', 'kỳ ảo', 'thiên hà', 'dải ngân hà', 'hành tinh', 'phi hành gia', 'phép thuật', 'thế giới kỳ diệu', 'fantasy', 'exploration', 'universe', 'cosmos', 'galaxy', 'imagination', 'hope', 'magical', 'wonder'],
      },
    ],
  },
  {
    id: 'lifestyle-culture',
    en: 'Lifestyle & Identity',
    vi: 'Đời sống & Bản sắc',
    short: 'Đời sống',
    shortEn: 'Life',
    items: [
      {
        slug: 'local-pride',
        en: 'Hue & Vietnam',
        vi: 'Huế & Việt Nam',
        aliases: ['Local Pride (Huế & Việt Nam)', 'Bản sắc Huế / Văn hóa Việt', 'Local Pride', 'Huế', 'Hue', 'Việt Nam'],
        keywords: ['huế', 'cố đô', 'việt nam', 'đại nội', 'sông hương', 'cầu tràng tiền', 'bún bò huế', 'quà lưu niệm huế', 'bản sắc việt', 'áo huế'],
      },
      {
        slug: 'countryside-nature',
        en: 'Nature',
        vi: 'Thiên nhiên',
        aliases: ['Countryside / Nature', 'Thiên nhiên & Đồng quê', 'Countryside', 'Đồng quê'],
        keywords: ['thiên nhiên', 'đồng quê', 'cây cối', 'hoa lá', 'núi rừng', 'biển', 'hoàng hôn', 'nature', 'chill'],
      },
      {
        slug: 'city-urban',
        en: 'City / Urban',
        vi: 'Thành thị',
        aliases: ['Thành thị & Kiến trúc', 'City', 'Urban', 'Kiến trúc'],
        keywords: ['thành thị', 'kiến trúc', 'phố xá', 'city', 'urban', 'đô thị', 'đường phố', 'sài gòn', 'hà nội', 'huế'],
      },
      {
        slug: 'pets',
        en: 'Pets & Animals',
        vi: 'Thú cưng',
        aliases: ['Pets (Cat / Dog)', 'Pets', 'Cat', 'Dog', 'Động vật'],
        keywords: ['thú cưng', 'mèo', 'chó', 'cún', 'boss', 'sen', 'cat', 'dog', 'pets', 'capybara', 'gấu', 'động vật'],
      },
      {
        slug: 'food-drink',
        en: 'Food & Coffee',
        vi: 'Ẩm thực / Cà phê',
        aliases: ['Food & Drink (Coffee / Tea)', 'Ẩm thực & Cà phê', 'Food', 'Drink', 'Coffee', 'Tea'],
        keywords: ['ẩm thực', 'cà phê', 'cafe', 'coffee', 'cà phê muối', 'trà sữa', 'matcha', 'đồ ăn', 'bún bò', 'phở', 'bánh mì', 'bia'],
      },
      {
        slug: 'music',
        en: 'Music',
        vi: 'Âm nhạc',
        aliases: ['Music (Indie / Rock / Rap)', 'Indie', 'Rock', 'Rap'],
        keywords: ['âm nhạc', 'music', 'indie', 'rock', 'rap', 'hiphop', 'guitar', 'band', 'vinyl', 'nhạc'],
      },
      {
        slug: 'travel-camping',
        en: 'Travel',
        vi: 'Du lịch',
        aliases: ['Travel & Camping', 'Du lịch & Cắm trại', 'Camping', 'Phượt'],
        keywords: ['du lịch', 'cắm trại', 'camping', 'phượt', 'khám phá', 'travel', 'biển', 'núi', 'chill', 'check-in'],
      },
      {
        slug: 'cars-motorsport',
        en: 'Cars & Racing',
        vi: 'Xe cộ / Racing',
        aliases: ['Cars', 'Racing', 'JDM', 'F1', 'Moto', 'Siêu xe'],
        keywords: ['xe', 'xe cộ', 'ô tô', 'siêu xe', 'racing', 'f1', 'jdm', 'porsche', 'moto', 'xe máy', 'tốc độ', 'đua xe'],
      },
      {
        slug: 'sport-gym',
        en: 'Sport & Gym',
        vi: 'Thể thao / Gym',
        aliases: ['Thể thao', 'Sport', 'Gym'],
        keywords: ['thể thao', 'gym', 'fitness', 'bóng đá', 'bóng rổ', 'cầu lông', 'pickleball', 'chạy bộ', 'workout'],
      },
      {
        slug: 'horoscope-tarot',
        en: 'Zodiac & Tarot',
        vi: 'Hoàng đạo / Tarot',
        aliases: ['Horoscope & Tarot', 'Cung hoàng đạo & Tarot', 'Horoscope', 'Tarot', 'Cung hoàng đạo'],
        keywords: ['cung hoàng đạo', 'tarot', 'chiêm tinh', 'zodiac', 'horoscope', 'tâm linh', 'mặt trăng', 'vũ trụ'],
      },
      {
        slug: 'motivational-quotes',
        en: 'Quotes',
        vi: 'Châm ngôn / Quotes',
        aliases: ['Motivational Quotes', 'Câu nói truyền cảm hứng', 'Motivational'],
        keywords: ['châm ngôn', 'quotes', 'câu nói hay', 'truyền cảm hứng', 'tích cực', 'động lực', 'trích dẫn'],
      },
      {
        slug: 'career-office-it',
        en: 'Career & IT',
        vi: 'Nghề nghiệp / IT',
        aliases: ['Career / Office / IT', 'Nghề nghiệp / Dân văn phòng', 'Career', 'Office', 'IT'],
        keywords: ['nghề nghiệp', 'văn phòng', 'công sở', 'it', 'lập trình', 'coder', 'developer', 'deadline', 'designer', 'bác sĩ', 'giáo viên'],
      },
      {
        slug: 'tattoo-style',
        en: 'Tattoo Style',
        vi: 'Hình xăm / Tattoo',
        aliases: ['Phong cách hình xăm', 'Tattoo'],
        keywords: ['hình xăm', 'tattoo', 'old school', 'rồng', 'hổ', 'hoa hồng', 'rắn', 'cá tính', 'nghệ thuật xăm'],
      },
    ],
  },
  {
    id: 'audience-occasions',
    en: 'Audience & Occasions',
    vi: 'Đối tượng & Dịp tặng',
    short: 'Dịp tặng',
    shortEn: 'Gifts',
    items: [
      {
        slug: 'boys-men',
        en: 'Men',
        vi: 'Nam',
        aliases: ['Boys / Men', 'Boys'],
        keywords: ['nam', 'áo nam', 'con trai', 'men', 'mạnh mẽ', 'basic nam', 'form rộng'],
      },
      {
        slug: 'girls-women',
        en: 'Women',
        vi: 'Nữ',
        aliases: ['Girls / Women', 'Girls'],
        keywords: ['nữ', 'áo nữ', 'con gái', 'women', 'xinh', 'cá tính', 'baby tee'],
      },
      {
        slug: 'unisex',
        en: 'Unisex',
        vi: 'Unisex',
        aliases: ['Unisex (Phi giới tính)', 'Phi giới tính'],
        keywords: ['unisex', 'phi giới tính', 'nam nữ đều mặc được', 'form rộng', 'oversize'],
      },
      {
        slug: 'kids',
        en: 'Kids',
        vi: 'Trẻ em',
        aliases: ['Trẻ em / Kids', 'Bé trai', 'Bé gái'],
        keywords: ['trẻ em', 'kids', 'áo bé', 'bé trai', 'bé gái', 'dễ thương', 'khủng long', 'siêu nhân'],
      },
      {
        slug: 'couple',
        en: 'Couple',
        vi: 'Áo đôi',
        aliases: ['Áo cặp'],
        keywords: ['áo đôi', 'áo cặp', 'couple', 'người yêu', 'tình yêu', 'valentine', 'kỷ niệm', 'love'],
      },
      {
        slug: 'besties',
        en: 'Besties',
        vi: 'Bạn thân',
        aliases: ['Hội bạn thân'],
        keywords: ['bạn thân', 'hội bạn thân', 'besties', 'bff', 'nhóm bạn', 'đi chơi'],
      },
      {
        slug: 'family',
        en: 'Family',
        vi: 'Gia đình',
        aliases: ['Áo gia đình'],
        keywords: ['gia đình', 'áo gia đình', 'family', 'bố mẹ', 'con cái', 'du lịch gia đình'],
      },
      {
        slug: 'team-group',
        en: 'Team & Class',
        vi: 'Áo lớp / Nhóm',
        aliases: ['Team / Group', 'Đồng phục nhóm / CLB', 'Team', 'Group', 'Áo lớp', 'Đồng phục'],
        keywords: ['áo lớp', 'áo nhóm', 'đồng phục', 'clb', 'câu lạc bộ', 'team building', 'công ty', 'quán cà phê'],
      },
      {
        slug: 'custom-photo',
        en: 'Custom Photo',
        vi: 'In ảnh cá nhân',
        aliases: ['Custom Photo (In ảnh thật)', 'In ảnh thật'],
        keywords: ['in ảnh cá nhân', 'in ảnh thật', 'in ảnh người yêu', 'in ảnh thú cưng', 'in ảnh gia đình', 'custom photo', 'thiết kế riêng'],
      },
      {
        slug: 'gift-birthday',
        en: 'Birthday Gift',
        vi: 'Quà sinh nhật',
        aliases: ['Gift / Birthday', 'Quà tặng sinh nhật', 'Gift', 'Birthday'],
        keywords: ['quà sinh nhật', 'quà tặng', 'sinh nhật', 'birthday', 'gift', 'bất ngờ', 'ý nghĩa'],
      },
      {
        slug: 'holidays-events',
        en: 'Holidays & Events',
        vi: 'Lễ Tết & Sự kiện',
        aliases: ['Tết', 'Noel', 'Giáng sinh', 'Halloween', 'Valentine', 'Sự kiện'],
        keywords: ['lễ tết', 'tết', 'noel', 'giáng sinh', 'halloween', 'valentine', 'trung thu', 'sự kiện', '8/3', '20/10', 'festival huế'],
      },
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

export function getStyleKeywords(rawCategories: string[]): string[] {
  const set = new Set<string>();
  for (const raw of rawCategories) {
    const meta = findStyleMeta(raw);
    if (meta) {
      set.add(meta.vi.toLowerCase());
      set.add(meta.en.toLowerCase());
      for (const kw of meta.keywords ?? []) {
        set.add(kw.toLowerCase());
      }
      for (const alias of meta.aliases ?? []) {
        set.add(alias.toLowerCase());
      }
    } else if (raw.trim()) {
      set.add(raw.trim().toLowerCase());
    }
  }
  return Array.from(set);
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
