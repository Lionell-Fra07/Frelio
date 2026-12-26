import { ChangedValue, rise } from '@/components/ui/motion';
import { feedback } from '@/components/ui/feedback';
import { EmptyArt } from '@/components/ui/EmptyArt';
import { motion } from '@/constants/theme';
import { useId, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Circle, Line } from 'react-native-svg';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useWorkspace } from '@/services/workspace';
import { sumMoney, iso, series, money, periods, type Period } from '@/services/ledger';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/fields';
import { T, Tap, layout, Row } from '@/components/ui/primitives';

export function RevenueChart({
  period,
  setPeriod,
  expenses = false,
}: {
  period: Period;
  setPeriod: (v: Period) => void;
  expenses?: boolean;
}) {
  const { records, profile } = useWorkspace(),
    [open, setOpen] = useState(false);
  const today=iso();
  const data = useMemo(
    () => series(records, profile.currency, period,new Date(today+"T12:00:00")),
    [records, profile.currency, period,today],
  );
  const gradient = useId().replace(/[^a-zA-Z0-9]/g, '') + 'fill';
  const chartKey =
    period + data.map((v) => [v.from, v.income, expenses ? v.expense : ''].join('/')).join('|');
  const total = sumMoney(data.map(v=>v.income));
  const peak = Math.max(...data.map((v) => Math.max(v.income, expenses ? v.expense : 0)), 1);
  if (!Number.isFinite(peak) || !Number.isFinite(total))
    return <T accessibilityRole="alert">This chart exceeds the supported amount range.</T>;
  const closed = series(records, profile.currency, '3 months').slice(0, 2);
  const change =
    closed[0].income > 0 && closed[1].income > 0
      ? Math.round(100 * (closed[1].income / closed[0].income - 1))
      : null;
  const step = 10 ** Math.floor(Math.log10(peak)),
    max = Math.ceil(peak / step) * step;
  const xs = data.map((_, i) => (data.length === 1 ? 160 : 4 + (i * 312) / (data.length - 1)));
  const y = (value: number) => 100 - (92 * value) / max;
  function line(key: 'income' | 'expense') {
    return data
      .map((v, i) => {
        if (i === 0) return 'M' + xs[i] + ' ' + y(v[key]);
        const mid = (xs[i - 1] + xs[i]) / 2;
        return (
          'C' +
          mid +
          ' ' +
          y(data[i - 1][key]) +
          ' ' +
          mid +
          ' ' +
          y(v[key]) +
          ' ' +
          xs[i] +
          ' ' +
          y(v[key])
        );
      })
      .join(' ');
  }
  return (
    <View
      style={{
        backgroundColor: '#132F3D',
        borderRadius: 24,
        padding: 19,
        gap: 12,
        overflow: 'hidden',
      }}
    >
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 360 280"
          preserveAspectRatio="none"
          aria-hidden
        >
          <Defs>
            <LinearGradient id={gradient + 'base'} x1="0" y1="0" x2="1" y2="0.85">
              <Stop offset="0" stopColor="#102839" />
              <Stop offset=".55" stopColor="#153947" />
              <Stop offset="1" stopColor="#14514F" />
            </LinearGradient>
            <LinearGradient id={gradient + 'light'} x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor="#87FBD4" stopOpacity="0" />
              <Stop offset="1" stopColor="#87FBD4" stopOpacity=".14" />
            </LinearGradient>
          </Defs>
          <Rect width="360" height="280" fill={'url(#' + gradient + 'base)'} />
          {[0, 24, 48].map((offset) => (
            <Path
              key={offset}
              d={`M110 0 Q240 ${50 + offset} 360 ${175 + offset} V0Z`}
              fill={'url(#' + gradient + 'light)'}
              stroke="#B3FFED"
              strokeOpacity=".09"
            />
          ))}
        </Svg>
      </View>
      <View style={[layout.between, { flexWrap: 'wrap' }]}>
        <View style={[layout.row, { gap: 7 }]}>
          <Icon name="chart" size={16} color="#8FDDBF" />
          <T variant="micro" color="#B9DDD5">
            {expenses ? 'CASH FLOW' : 'REVENUE OVERVIEW'}
          </T>
        </View>
        <Tap
          onPress={() => setOpen(true)}
          label="Select chart period"
          style={[
            layout.row,
            {
              minHeight: 44,
              paddingHorizontal: 12,
              borderWidth: 1,
              borderColor: '#FFFFFF47',
              backgroundColor: '#09283950',
              borderRadius: 12,
              gap: 7,
            },
          ]}
        >
          <T variant="small" color="#F0F8F5">
            {period}
          </T>
          <Icon name="down" size={13} color="#D4E9E4" />
        </Tap>
      </View>
      <View style={[layout.between, { flexWrap: 'wrap' }]}>
        <ChangedValue value={money(total, profile.currency)}>
          <T
            adjustsFontSizeToFit
            numberOfLines={1}
            minimumFontScale={0.55}
            color="#FFFFFF"
            variant="value"
            style={{ fontSize: 40, lineHeight: 49, letterSpacing: -1.7 }}
          >
            {money(total, profile.currency)}
          </T>
          <T color="#B9CECF" variant="small">
            Paid income · {profile.currency}
          </T>
        </ChangedValue>
        {change !== null && (
          <View
            style={{
              alignSelf: 'flex-end',
              backgroundColor: '#244651',
              borderRadius: 10,
              paddingHorizontal: 9,
              paddingVertical: 5,
            }}
          >
            <T variant="small" color="#C4ECDD">
              {change > 0 ? '+' : ''}
              {change}% · {closed[1].label} vs {closed[0].label}
            </T>
          </View>
        )}
      </View>
      {data.some((v) => v.income > 0 || (expenses && v.expense > 0)) ? (
        <>
          <Animated.View
            key={chartKey}
            entering={FadeIn.duration(motion.reveal).reduceMotion(ReduceMotion.System)}
            accessible
            accessibilityLabel={data
              .map(
                (v) =>
                  v.label +
                  ' income ' +
                  money(v.income, profile.currency) +
                  (expenses ? ', expenses ' + money(v.expense, profile.currency) : ''),
              )
              .join('. ')}
            style={[layout.row, { alignItems: 'stretch', gap: 9 }]}
          >
            <View style={{ justifyContent: 'space-between', paddingTop: 2, paddingBottom: 0 }}>
              {[max, max / 2, 0].map((v) => (
                <T key={v} variant="small" color="#B0C5C7" style={{ fontSize: 11 }}>
                  {money(v, profile.currency, true)}
                </T>
              ))}
            </View>
            <View style={{ flex: 1, height: 100 }}>
              <Svg width="100%" height="100%" viewBox="0 0 320 105" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                    <Stop offset="0" stopColor="#68D7AD" stopOpacity=".38" />
                    <Stop offset="1" stopColor="#68D7AD" stopOpacity=".03" />
                  </LinearGradient>
                </Defs>
                {[8, 54, 100].map((v) => (
                  <Line
                    key={v}
                    x1="0"
                    y1={v}
                    x2="320"
                    y2={v}
                    stroke="#405965"
                    strokeWidth=".7"
                    strokeDasharray="3 5"
                  />
                ))}
                <Path
                  d={line('income') + ' L' + xs.at(-1) + ' 100 L' + xs[0] + ' 100 Z'}
                  fill={'url(#' + gradient + ')'}
                />
                <Path
                  d={line('income')}
                  fill="none"
                  stroke="#8BE7C2"
                  strokeLinecap="round"
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                />
                {expenses && (
                  <Path
                    d={line('expense')}
                    fill="none"
                    stroke="#F0AC9D"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {data.length === 1 && expenses && (
                  <Circle cx={xs[0]} cy={y(data[0].expense)} r={3} fill="#F0AC9D" />
                )}
                {data.length === 1 && (
                  <Circle cx={xs[0]} cy={y(data[0].income)} r={3} fill="#8BE7C2" />
                )}
              </Svg>
            </View>
          </Animated.View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginLeft: 40 }}>
            {data.map((v, i) =>
              data.length <= 7 || i % 2 === 0 || i === data.length - 1 ? (
                <T key={v.from} color="#B8CCCE" variant="small" style={{ fontSize: 11 }}>
                  {v.label}
                </T>
              ) : null,
            )}
          </View>
          {expenses && (
            <View style={layout.row}>
              <T variant="small" color="#8BE7C2">
                ● Income
              </T>
              <T variant="small" color="#F0AC9D">
                ● Expenses
              </T>
            </View>
          )}
        </>
      ) : (
        <Animated.View
          key={period}
          entering={rise}
          style={[
            layout.row,
            { paddingTop: 15, paddingBottom: 6, borderTopWidth: 1, borderColor: '#FFFFFF24' },
          ]}
        >
          <EmptyArt icon="chart" size={72} inverted />
          <View style={[layout.flex, { gap: 4 }]}>
            <T variant="heading" color="#E8F5F0">
              {expenses ? 'No transactions in this period' : 'No income in this period'}
            </T>
            <T variant="small" color="#B9CECF">
              {expenses ? 'Paid invoices and recorded expenses' : 'Paid invoices'} in{' '}
              {profile.currency} will appear here.
            </T>
          </View>
        </Animated.View>
      )}
      {open && (
        <Sheet title="Chart period" close={() => setOpen(false)}>
          {periods.map((v) => (
            <Row
              key={v}
              title={v}
              end={period === v ? <Icon name="check" /> : undefined}
              onPress={() => {
                if (period !== v) feedback('selection');
                setPeriod(v);
                setOpen(false);
              }}
            />
          ))}
        </Sheet>
      )}
    </View>
  );
}
