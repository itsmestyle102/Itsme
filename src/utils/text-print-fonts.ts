/**
 * Google Fonts catalog for the text composer. Every family here was checked to ship a
 * `vietnamese` subset. Pure data, no imports: nothing is downloaded until a font is used.
 */

export type TextPrintFontId = string;
export type TextPrintFontCategory = 'display' | 'sans' | 'script' | 'hand' | 'serif' | 'tech';

export interface TextPrintFontDef {
  /** Fixed id stored in plain JSON specs and share links */
  readonly id: TextPrintFontId;
  /** Exact Google Font family name (also printed in Zalo messages for 300 DPI vector export) */
  readonly family: string;
  /** Font weight requested from Google Fonts CSS2 */
  readonly weight: number;
  readonly fallback: 'sans-serif' | 'serif' | 'cursive' | 'monospace';
  /** Exact `family=` value for `https://fonts.googleapis.com/css2` */
  readonly googleSpec: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly category: TextPrintFontCategory;
  /** Line-height multiplier tuned to keep Vietnamese stacked diacritics separated across lines */
  readonly lineHeight: number;
}

export const TEXT_PRINT_FONT_CATEGORIES: ReadonlyArray<{
  readonly id: TextPrintFontCategory;
  readonly nameVi: string;
  readonly nameEn: string;
}> = Object.freeze([
  { id: 'display', nameVi: 'Đậm nổi', nameEn: 'Bold' },
  { id: 'script', nameVi: 'Bay bướm', nameEn: 'Script' },
  { id: 'hand', nameVi: 'Viết tay', nameEn: 'Hand' },
  { id: 'sans', nameVi: 'Hiện đại', nameEn: 'Modern' },
  { id: 'serif', nameVi: 'Cổ điển', nameEn: 'Classic' },
  { id: 'tech', nameVi: 'Công nghệ', nameEn: 'Tech' },
]);

const CATEGORY_DEFAULTS: Record<TextPrintFontCategory, { fallback: TextPrintFontDef['fallback']; lineHeight: number }> = {
  display: { fallback: 'sans-serif', lineHeight: 1.28 },
  sans: { fallback: 'sans-serif', lineHeight: 1.28 },
  script: { fallback: 'cursive', lineHeight: 1.42 },
  hand: { fallback: 'cursive', lineHeight: 1.4 },
  serif: { fallback: 'serif', lineHeight: 1.32 },
  tech: { fallback: 'monospace', lineHeight: 1.32 },
};

/** `[id, family, weight]` per category. Ids are permanent (they live in share links). */
const CATALOG: Record<TextPrintFontCategory, ReadonlyArray<readonly [string, string, number]>> = {
  display: [
    ['anton', 'Anton', 400],
    ['oswald', 'Oswald', 700],
    ['paytone', 'Paytone One', 400],
    ['bangers', 'Bangers', 400],
    ['bungee', 'Bungee', 400],
    ['bungee-shade', 'Bungee Shade', 400],
    ['bungee-inline', 'Bungee Inline', 400],
    ['alfa', 'Alfa Slab One', 400],
    ['sigmar', 'Sigmar', 400],
    ['sigmar-one', 'Sigmar One', 400],
    ['black-ops', 'Black Ops One', 400],
    ['dela', 'Dela Gothic One', 400],
    ['rowdies', 'Rowdies', 700],
    ['coiny', 'Coiny', 400],
    ['grandstander', 'Grandstander', 800],
    ['jaro', 'Jaro', 400],
    ['oi', 'Oi', 400],
    ['potta', 'Potta One', 400],
    ['barriecito', 'Barriecito', 400],
    ['riot', 'Protest Riot', 400],
    ['revolution', 'Protest Revolution', 400],
    ['guerrilla', 'Protest Guerrilla', 400],
    ['strike', 'Protest Strike', 400],
    ['big-shoulders', 'Big Shoulders Display', 800],
  ],
  script: [
    ['dancing', 'Dancing Script', 700],
    ['pacifico', 'Pacifico', 400],
    ['lobster', 'Lobster', 400],
    ['great-vibes', 'Great Vibes', 400],
    ['charm', 'Charm', 700],
    ['charmonman', 'Charmonman', 700],
    ['allura', 'Allura', 400],
    ['alex-brush', 'Alex Brush', 400],
    ['pinyon', 'Pinyon Script', 400],
    ['birthstone', 'Birthstone', 400],
    ['corinthia', 'Corinthia', 700],
    ['ms-madi', 'Ms Madi', 400],
    ['windsong', 'WindSong', 500],
    ['style-script', 'Style Script', 400],
    ['water-brush', 'Water Brush', 400],
    ['licorice', 'Licorice', 400],
    ['lavishly', 'Lavishly Yours', 400],
    ['fuemen', 'Grechen Fuemen', 400],
    ['updock', 'Updock', 400],
    ['sansita', 'Sansita Swashed', 700],
  ],
  hand: [
    ['patrick', 'Patrick Hand', 400],
    ['itim', 'Itim', 400],
    ['mali', 'Mali', 700],
    ['sriracha', 'Sriracha', 400],
    ['shantell', 'Shantell Sans', 700],
    ['mansalva', 'Mansalva', 400],
    ['amatic', 'Amatic SC', 700],
    ['fuzzy', 'Fuzzy Bubbles', 700],
    ['sedgwick', 'Sedgwick Ave', 400],
    ['sedgwick-display', 'Sedgwick Ave Display', 400],
  ],
  sans: [
    ['be-vietnam', 'Be Vietnam Pro', 700],
    ['quicksand', 'Quicksand', 700],
    ['montserrat', 'Montserrat', 800],
    ['nunito', 'Nunito', 800],
    ['lexend', 'Lexend', 700],
    ['raleway', 'Raleway', 800],
    ['josefin', 'Josefin Sans', 700],
    ['comfortaa', 'Comfortaa', 700],
    ['baloo', 'Baloo 2', 700],
    ['exo', 'Exo 2', 800],
    ['saira', 'Saira Condensed', 800],
    ['barlow', 'Barlow Condensed', 800],
    ['unbounded', 'Unbounded', 700],
  ],
  serif: [
    ['playfair', 'Playfair Display', 700],
    ['lora', 'Lora', 700],
    ['merriweather', 'Merriweather', 900],
    ['cormorant', 'Cormorant Garamond', 700],
    ['fraunces', 'Fraunces', 800],
    ['yeseva', 'Yeseva One', 400],
    ['prata', 'Prata', 400],
    ['old-standard', 'Old Standard TT', 700],
    ['noto-serif', 'Noto Serif Display', 800],
  ],
  tech: [
    ['space-mono', 'Space Mono', 700],
    ['jetbrains', 'JetBrains Mono', 800],
    ['chakra', 'Chakra Petch', 700],
    ['tektur', 'Tektur', 700],
    ['vt323', 'VT323', 400],
    ['handjet', 'Handjet', 700],
  ],
};

export const TEXT_PRINT_FONTS: readonly TextPrintFontDef[] = Object.freeze(
  TEXT_PRINT_FONT_CATEGORIES.flatMap(({ id: category }) =>
    CATALOG[category].map(([id, family, weight]) =>
      Object.freeze({
        id,
        family,
        weight,
        ...CATEGORY_DEFAULTS[category],
        googleSpec: family.replace(/ /g, '+') + (weight === 400 ? '' : `:wght@${weight}`),
        labelVi: family,
        labelEn: family,
        category,
      }),
    ),
  ),
);
