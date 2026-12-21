import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { usePalette } from '@/hooks/use-theme';
import type { IconName } from './Icon';

// Decorative only. No axis, labels or plotted records in an empty ledger.
export function EmptyArt({
  icon,
  size = 124,
  inverted = false,
}: {
  icon: IconName;
  size?: number;
  inverted?: boolean;
}) {
  const p = usePalette();
  const ink = inverted ? '#A4F3D7' : p.teal;
  const fill = inverted ? '#235862' : p.tint;
  const base = inverted ? '#143A46' : p.surface;
  const accent = inverted ? '#629FAD' : p.blue;
  const paper = icon === 'invoice' || icon === 'expense' || icon === 'task';
  return (
    <Svg width={size} height={size * 0.68} viewBox="0 0 140 96" aria-hidden>
      <Circle cx="70" cy="49" r="43" fill={fill} />
      <Circle cx="21" cy="60" r="3" fill={accent} opacity=".6" />
      <Circle cx="114" cy="22" r="4" fill={ink} opacity=".4" />
      <G strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" stroke={ink} fill="none">
        <Path d="M24 23v10m-5-5h10M116 60v7m-3.5-3.5h7" />
        {icon === 'client' ? (
          <>
            <Path d="M40 50Q70 2 100 50M40 50Q70 97 100 50" strokeDasharray="3 6" stroke={accent} />
            {[38, 102, 70].map((x, i) => (
              <G
                key={x}
                transform={`translate(${x} ${i === 2 ? 39 : 59}) scale(${i === 2 ? 1.35 : 0.9})`}
              >
                <Circle r="18" fill={base} />
                <Circle cy="-4" r="5" fill={fill} />
                <Path d="M-10 10C-9 1 9 1 10 10" />
              </G>
            ))}
          </>
        ) : paper ? (
          <>
            {icon === 'invoice' && (
              <Rect
                x="42"
                y="20"
                width="44"
                height="58"
                rx="5"
                fill={base}
                stroke={accent}
                transform="rotate(-12 64 49)"
              />
            )}
            <Path
              d={
                icon === 'expense'
                  ? 'M48 18H92V78L81 72L70 78L59 72L48 78Z'
                  : 'M51 19H85L97 31V77H51Z'
              }
              fill={base}
            />
            {icon === 'task' ? (
              <Path d="M59 34l3 3 6-7m6 4h11M59 48l3 3 6-7m6 4h11M60 61h5m9 0h11" />
            ) : (
              <>
                <Path d="M60 34h13M60 44h22M60 51h22" />
                <Path d="M73 64h10" stroke={accent} strokeWidth={4} />
              </>
            )}
          </>
        ) : icon === 'chart' || icon === 'finance' ? (
          <>
            <Circle cx="70" cy="48" r="30" stroke={accent} strokeWidth="12" opacity=".55" />
            <Path d="M70 18A30 30 0 0 1 99 55" strokeWidth="12" />
            <Path d="M59 44h21l-6-6m6 14H59l6 6" strokeWidth="3" />
          </>
        ) : (
          <>
            <Path d="M36 70V29Q36 24 41 24H60L68 32H98Q103 32 103 37V70Z" fill={base} />
            <Rect
              x="46"
              y="35"
              width="50"
              height="32"
              rx="4"
              transform="rotate(-9 71 51)"
              fill={base}
              stroke={accent}
            />
            <Path
              d="M38 70L33 48Q32 43 38 43H104Q110 43 108 49L102 71Q101 75 96 75H44Q39 75 38 70Z"
              fill={fill}
            />
            <Path d="M62 55H78" />
          </>
        )}
      </G>
    </Svg>
  );
}
