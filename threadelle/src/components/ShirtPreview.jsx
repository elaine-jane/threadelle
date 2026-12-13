import { COLORS } from '../data/catalog';

// A little picture of a shirt with the print area
export default function ShirtPreview({ color, location, imageUrl }) {
  const sleeve = location === 'Sleeve';
  const box = sleeve ? { x: 22, y: 48, width: 20, height: 20, transform: 'rotate(-35 32 58)' } : { x: 72, y: 68, width: 56, height: 56 };

  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={'Shirt preview, ' + location + ' print'}>
      <path d="M60 20 L20 52 L42 82 L56 72 L56 184 L144 184 L144 72 L158 82 L180 52 L140 20 Q100 46 60 20Z" fill={COLORS[color] || '#ccc'} stroke="#9aa" strokeWidth="2" />
      {imageUrl ? <image href={imageUrl} {...box} preserveAspectRatio="xMidYMid meet" /> : <rect {...box} fill="none" stroke="#999" strokeDasharray="4" />}
      <text x="100" y="198" fontSize="11" textAnchor="middle" fill="#888">
        {location}
      </text>
    </svg>
  );
}
