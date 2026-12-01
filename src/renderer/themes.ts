export type ThemeId = 'geometric' | 'dark' | 'win95' | 'xbomb';

export interface ThemeMeta {
  readonly id: ThemeId;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
}

export const THEME_OPTIONS: readonly ThemeMeta[] = [
  {
    id: 'geometric',
    name: 'Geometric Light',
    shortName: 'Light',
    description: 'Clean mathematical paper palette with subtle tile-type tinting.',
  },
  {
    id: 'dark',
    name: 'Geometric Dark',
    shortName: 'Dark',
    description: 'Deep slate night mode with high-contrast numbers.',
  },
  {
    id: 'win95',
    name: 'Classic Windows (95)',
    shortName: 'Win95',
    description: 'Beveled silver chrome, smiley reset, and retro-digital 7-segment LED clock.',
  },
  {
    id: 'xbomb',
    name: 'Retro X11 / Xbomb',
    shortName: 'Xbomb',
    description: 'Authentic XBomb V2.2b X11 look: crisp black-on-white lines, stippled tiles, UXB counter.',
  },
];

export interface CanvasThemePalette {
  readonly background: string;
  readonly borderUnrevealed: string;
  readonly borderRevealed: string;
  readonly hoverStroke: string;
  readonly neighborStroke: string;
  readonly chordPreviewFill: string;
  readonly chordPreviewStroke: string;
  readonly explodedFill: string;
  readonly lostMineFill: string;
  readonly mineColor: string;
  readonly mineGlint: string;
  readonly flagPole: string;
  readonly flagPennant: string;
  readonly questionColor: string;
  readonly wrongFlagColor: string;
  readonly bevel3d: boolean;
  readonly stipplePattern: boolean;
  readonly monoNumbers: boolean;
  readonly bevelLight: string;
  readonly bevelDark: string;
  readonly numberColors: Readonly<Record<number, string>>;
  readonly defaultNumberColor: string;
  unrevealedFill(tileType: string, isHovered: boolean, isNeighbor: boolean): string;
  revealedFill(tileType: string, isNeighbor: boolean): string;
}

function tileShadeBucket(tileType: string): 0 | 1 | 2 {
  switch (tileType) {
    case 'thick-rhomb':
    case 'kite':
    case 'hex':
    case 'octagon':
    case 'ab-square':
    case 'square':
    case 'cairo-h':
    case 'rhomb-0':
    case 'tri-up':
    case 'hat':
    case 'spectre':
    case 'dodecagon':
    case 'p1-pentagon':
    case 'floret-a':
    case 'pinwheel-0':
    case 'chair-0':
    case 'voronoi-0':
    case 'islamic-cross':
    case 'herringbone-h':
    case 'laves-0':
      return 0;
    case 'thin-rhomb':
    case 'dart':
    case 'ab-rhomb':
    case 'square-rot':
    case 'cairo-v':
    case 'rhomb-1':
    case 'tri-down':
    case 'hat-reflected':
    case 'spectre-mystic':
    case 'p1-diamond':
    case 'floret-b':
    case 'pinwheel-1':
    case 'pinwheel-3':
    case 'chair-1':
    case 'chair-3':
    case 'voronoi-1':
    case 'voronoi-3':
    case 'islamic-star':
    case 'herringbone-v':
    case 'laves-1':
      return 1;
    case 'rhomb-2':
    case 'p1-boat':
    case 'p1-star':
    case 'pinwheel-2':
    case 'chair-2':
    case 'voronoi-2':
    case 'laves-2':
      return 2;
    default:
      return 0;
  }
}

const GEOMETRIC_LIGHT: CanvasThemePalette = {
  background: '#eef2f7',
  borderUnrevealed: '#7b93ad',
  borderRevealed: '#cbd5e1',
  hoverStroke: '#2563eb',
  neighborStroke: 'rgba(37, 99, 235, 0.35)',
  chordPreviewFill: '#e2e8f0',
  chordPreviewStroke: '#2563eb',
  explodedFill: '#fca5a5',
  lostMineFill: '#fee2e2',
  mineColor: '#0f172a',
  mineGlint: '#ffffff',
  flagPole: '#1e293b',
  flagPennant: '#e11d48',
  questionColor: '#475569',
  wrongFlagColor: '#dc2626',
  bevel3d: false,
  stipplePattern: false,
  monoNumbers: false,
  bevelLight: '#ffffff',
  bevelDark: '#64748b',
  numberColors: {
    1: '#1d4ed8',
    2: '#15803d',
    3: '#dc2626',
    4: '#4338ca',
    5: '#991b1b',
    6: '#0f766e',
    7: '#1e293b',
    8: '#475569',
    9: '#7c2d12',
    10: '#6b21a8',
    11: '#be185d',
    12: '#0369a1',
  },
  defaultNumberColor: '#0f172a',
  unrevealedFill(tileType, isHovered, isNeighbor) {
    if (isHovered) return '#b6cbe2';
    if (isNeighbor) return '#c5d7ea';
    const b = tileShadeBucket(tileType);
    if (b === 0) return '#cbd8e6';
    if (b === 1) return '#dce6f0';
    return '#c2d1e0';
  },
  revealedFill(tileType, isNeighbor) {
    if (isNeighbor) return '#edf4fc';
    const b = tileShadeBucket(tileType);
    if (b === 1) return '#f1f5f9';
    if (b === 2) return '#eef2f6';
    return '#f8fafc';
  },
};

const GEOMETRIC_DARK: CanvasThemePalette = {
  background: '#0b1120',
  borderUnrevealed: '#475569',
  borderRevealed: '#263348',
  hoverStroke: '#60a5fa',
  neighborStroke: 'rgba(96, 165, 250, 0.45)',
  chordPreviewFill: '#1e293b',
  chordPreviewStroke: '#60a5fa',
  explodedFill: '#991b1b',
  lostMineFill: '#451a1a',
  mineColor: '#f1f5f9',
  mineGlint: '#38bdf8',
  flagPole: '#e2e8f0',
  flagPennant: '#fb7185',
  questionColor: '#cbd5e1',
  wrongFlagColor: '#f87171',
  bevel3d: false,
  stipplePattern: false,
  monoNumbers: false,
  bevelLight: '#64748b',
  bevelDark: '#0f172a',
  numberColors: {
    1: '#60a5fa',
    2: '#4ade80',
    3: '#f87171',
    4: '#a78bfa',
    5: '#fb923c',
    6: '#2dd4bf',
    7: '#e2e8f0',
    8: '#94a3b8',
    9: '#facc15',
    10: '#e879f9',
    11: '#f472b6',
    12: '#38bdf8',
  },
  defaultNumberColor: '#f8fafc',
  unrevealedFill(tileType, isHovered, isNeighbor) {
    if (isHovered) return '#3b4f6b';
    if (isNeighbor) return '#2d3f59';
    const b = tileShadeBucket(tileType);
    if (b === 0) return '#243247';
    if (b === 1) return '#1d293b';
    return '#29384f';
  },
  revealedFill(tileType, isNeighbor) {
    if (isNeighbor) return '#172234';
    const b = tileShadeBucket(tileType);
    if (b === 1) return '#0f172a';
    if (b === 2) return '#131d32';
    return '#111b2e';
  },
};

const CLASSIC_WIN95: CanvasThemePalette = {
  background: '#bdbdbd',
  borderUnrevealed: '#7b7b7b',
  borderRevealed: '#808080',
  hoverStroke: '#000080',
  neighborStroke: 'rgba(0, 0, 128, 0.35)',
  chordPreviewFill: '#b0b0b0',
  chordPreviewStroke: '#000080',
  explodedFill: '#ff0000',
  lostMineFill: '#c0c0c0',
  mineColor: '#000000',
  mineGlint: '#ffffff',
  flagPole: '#000000',
  flagPennant: '#ff0000',
  questionColor: '#000000',
  wrongFlagColor: '#ff0000',
  bevel3d: true,
  stipplePattern: false,
  monoNumbers: false,
  bevelLight: '#ffffff',
  bevelDark: '#7b7b7b',
  numberColors: {
    1: '#0000ff',
    2: '#008000',
    3: '#ff0000',
    4: '#000080',
    5: '#800000',
    6: '#008080',
    7: '#000000',
    8: '#808080',
    9: '#4b0082',
    10: '#8b008b',
    11: '#b8860b',
    12: '#2f4f4f',
  },
  defaultNumberColor: '#000000',
  unrevealedFill(tileType, isHovered, isNeighbor) {
    if (isHovered) return '#cecece';
    if (isNeighbor) return '#c8c8d8';
    const b = tileShadeBucket(tileType);
    if (b === 0) return '#c0c0c0';
    if (b === 1) return '#cacaca';
    return '#b8b8b8';
  },
  revealedFill(tileType, isNeighbor) {
    if (isNeighbor) return '#cfd4dc';
    const b = tileShadeBucket(tileType);
    if (b === 1) return '#c6c6c6';
    return '#c0c0c0';
  },
};

const RETRO_XBOMB: CanvasThemePalette = {
  background: '#ffffff',
  borderUnrevealed: '#000000',
  borderRevealed: '#000000',
  hoverStroke: '#0000aa',
  neighborStroke: 'rgba(0, 0, 170, 0.45)',
  chordPreviewFill: '#e6e6e6',
  chordPreviewStroke: '#0000aa',
  explodedFill: '#ff9999',
  lostMineFill: '#ffffff',
  mineColor: '#000000',
  mineGlint: '#ffffff',
  flagPole: '#000000',
  flagPennant: '#cc0000',
  questionColor: '#000000',
  wrongFlagColor: '#cc0000',
  bevel3d: false,
  stipplePattern: true,
  monoNumbers: true,
  bevelLight: '#ffffff',
  bevelDark: '#000000',
  numberColors: {
    1: '#0000a0',
    2: '#007000',
    3: '#a00000',
    4: '#000060',
    5: '#700000',
    6: '#006868',
    7: '#000000',
    8: '#404040',
    9: '#663300',
    10: '#660066',
    11: '#990044',
    12: '#004466',
  },
  defaultNumberColor: '#000000',
  unrevealedFill(_tileType, isHovered, isNeighbor) {
    if (isHovered) return '#d8e4f5';
    if (isNeighbor) return '#e8eef7';
    return '#b8b8b8';
  },
  revealedFill(_tileType, isNeighbor) {
    if (isNeighbor) return '#eef3fc';
    return '#ffffff';
  },
};

const PALETTES: Record<ThemeId, CanvasThemePalette> = {
  geometric: GEOMETRIC_LIGHT,
  dark: GEOMETRIC_DARK,
  win95: CLASSIC_WIN95,
  xbomb: RETRO_XBOMB,
};

export function getThemePalette(theme: ThemeId): CanvasThemePalette {
  return PALETTES[theme] ?? GEOMETRIC_LIGHT;
}
