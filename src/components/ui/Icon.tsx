import { sizes } from '@/constants/theme';
import Svg, { Path } from 'react-native-svg';
import { usePalette } from '@/hooks/use-theme';
const paths = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  project:
    'M3 7h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 8V5a2 2 0 0 1 2-2h5l2 2h6a2 2 0 0 1 2 2',
  client:
    'M16 20v-2c0-3-3-5-7-5s-7 2-7 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM17 4q5 3 0 7m1 3q4 1 4 6',
  finance:
    'M3 18V6a2 2 0 0 1 2-2h13v4M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2Zm17 4h-5v4h5',
  more: 'M4 6h16M4 12h16M4 18h16',
  dots: 'M4 12h1m6 0h1m6 0h1',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  right: 'm9 5 7 7-7 7',
  back: 'm14 5-7 7 7 7',
  down: 'm6 9 6 6 6-6',
  up: 'm5 16 6-6 4 3 6-8m-6 0h6v6',
  out: 'M6 18 18 6M7 6h11v11',
  bell: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 2 4 0',
  invoice: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Zm4 5h6m-6 4h6',
  expense: 'M3 6h18v13H3Zm0 4h18m-14 5h3',
  calendar: 'M3 6h18v15H3Zm0 5h18M7 3v5m10-5v5',
  search: 'M16 16l5 5m-3-11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  check: 'm4 12 5 5L20 6',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-6v7l4 2',
  task: 'M4 4h16v16H4Zm3 8 3 3 6-7',
  chart: 'M3 3v17h18M7 15l4-5 4 2 5-7',
  layers: 'm12 3 10 5-10 5L2 8Zm-9 10 9 5 9-5m-18 5 9 5 9-5',
  mail: 'M3 5h18v14H3Zm0 1 9 7 9-7',
  phone: 'm5 3 4 1 1 5-3 1q2 5 7 7l2-3 5 2-1 4q-1 3-6 1Q3 17 2 7q0-3 3-4Z',
  edit: 'm4 16 12-12 4 4L8 20l-5 1Zm9-9 4 4',
  trash: 'M3 6h18M8 6V3h8v3M6 7l1 14h10l1-14',
  close: 'm6 6 12 12M6 18 18 6',
  flag: 'M5 21V3q4-2 8 1t7-1v10q-4 3-8 0t-7 0',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4-10v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
  business: 'M3 8h18v13H3Zm5 0V4h8v4M3 13q9 5 18 0',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-1v5m0-9v1',
  grid: 'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  sparkle: 'M10 3c.8 6.1 2.9 8.2 9 9-6.1.8-8.2 2.9-9 9-.8-6.1-2.9-8.2-9-9 6.1-.8 8.2-2.9 9-9ZM19 1v6m-3-3h6m-2 12v5m-2.5-2.5h5',
  chat: 'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2M8 9h9M8 13h5',
  copy: 'M9 9h11v12H9zM15 6V3H3v12h3',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  send: 'M12 20V4M5 11l7-7 7 7',
  latest: 'M12 4v16m-7-7 7 7 7-7',
  swap: 'M3 8h17l-4-4m5 12H4l4 4',
} as const;
export type IconName = keyof typeof paths;
export function Icon({
  name,
  filled = false,
  size = sizes.icon,
  color,
}: {
  name: IconName;
  filled?: boolean;
  size?: number;
  color?: string;
}) {
  const p = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path
        d={paths[name]}
        fill={filled ? color ?? p.ink : 'none'}
        stroke={color ?? p.ink}
        strokeWidth={size < 18 ? 1.95 : 1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <Path fill="#96E5C8" d="M5 29 17 8h8L13 29Z M18 29l7-12h8l-7 12Z M28 12l3-5h7l-3 5Z" />
    </Svg>
  );
}
