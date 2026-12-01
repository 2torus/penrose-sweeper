interface SevenSegmentDisplayProps {
  readonly value: string;
  readonly label: string;
}

// 7-segment bitmask: [a(top), b(top-right), c(bot-right), d(bot), e(bot-left), f(top-left), g(mid)]
const DIGIT_SEGMENTS: Record<string, readonly boolean[]> = {
  '0': [true, true, true, true, true, true, false],
  '1': [false, true, true, false, false, false, false],
  '2': [true, true, false, true, true, false, true],
  '3': [true, true, true, true, false, false, true],
  '4': [false, true, true, false, false, true, true],
  '5': [true, false, true, true, false, true, true],
  '6': [true, false, true, true, true, true, true],
  '7': [true, true, true, false, false, false, false],
  '8': [true, true, true, true, true, true, true],
  '9': [true, true, true, true, false, true, true],
  '-': [false, false, false, false, false, false, true],
  ' ': [false, false, false, false, false, false, false],
};

// Polygons in a 16x28 digit coordinate box
const SEGMENT_PATHS: readonly string[] = [
  '3,1 13,1 11,4 5,4',       // a (top)
  '14,2 14,13 11,11 11,5',   // b (top-right)
  '14,15 14,26 11,23 11,17', // c (bot-right)
  '3,27 13,27 11,24 5,24',   // d (bottom)
  '2,15 5,17 5,23 2,26',     // e (bot-left)
  '2,2 5,5 5,11 2,13',       // f (top-left)
  '3,14 5,12 11,12 13,14 11,16 5,16', // g (middle)
];

function DigitSvg({ char }: { readonly char: string }) {
  if (char === ':') {
    return (
      <svg className="led-colon" viewBox="0 0 8 28" aria-hidden="true">
        <circle cx="4" cy="9" r="1.8" className="led-on" />
        <circle cx="4" cy="19" r="1.8" className="led-on" />
      </svg>
    );
  }

  const mask = DIGIT_SEGMENTS[char] ?? DIGIT_SEGMENTS[' '];
  return (
    <svg className="led-digit" viewBox="0 0 16 28" aria-hidden="true">
      {SEGMENT_PATHS.map((pts, i) => (
        <polygon key={i} points={pts} className={mask[i] ? 'led-on' : 'led-off'} />
      ))}
    </svg>
  );
}

export function SevenSegmentDisplay({ value, label }: SevenSegmentDisplayProps) {
  return (
    <div className="led-bezel" role="status" aria-label={`${label}: ${value}`} title={label}>
      {value.split('').map((ch, idx) => (
        <DigitSvg key={idx} char={ch} />
      ))}
    </div>
  );
}
