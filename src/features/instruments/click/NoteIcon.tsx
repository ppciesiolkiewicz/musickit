import type { Subdivision } from "./click";

/** The note values in one beat, drawn: a quarter note, two eighths, a triplet (with its 3) or four sixteenths. */
export default function NoteIcon({ subdivision: n }: { subdivision: Subdivision }) {
  const gap = 9;
  const w = 10 + (n - 1) * gap;
  const stem = (i: number) => 8 + i * gap;
  return (
    <svg aria-hidden width={w} height={24} viewBox={`0 0 ${w} 24`} fill="currentColor">
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <ellipse cx={stem(i) - 3} cy={20} rx={3.4} ry={2.5} transform={`rotate(-20 ${stem(i) - 3} 20)`} />
          <rect x={stem(i) - 0.9} y={8} width={1.2} height={11.5} />
        </g>
      ))}
      {n > 1 && <rect x={stem(0) - 0.9} y={7.5} width={(n - 1) * gap + 1.2} height={2.4} />}
      {n === 4 && <rect x={stem(0) - 0.9} y={11.2} width={(n - 1) * gap + 1.2} height={2.4} />}
      {n === 3 && <text x={stem(1) - 0.3} y={6} fontSize={7.5} fontWeight={600} textAnchor="middle">3</text>}
    </svg>
  );
}
