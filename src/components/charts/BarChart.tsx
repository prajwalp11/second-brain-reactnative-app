import { Fragment, memo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { colors, fonts } from '@/theme/tokens';

export interface BarDatum {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarDatum[];
  height?: number;
}

const VALUE_ROW = 18; // space above bars for the value labels
const LABEL_ROW = 20; // space below bars for the x labels
const BAR_RATIO = 0.56; // bar width as a share of its slot
const MAX_BAR = 28;

const formatValue = (v: number) => (v % 1 === 0 ? `${v}` : v.toFixed(1));

/**
 * Minimal bar chart: rounded bars from zero, value on top, short label below, one baseline.
 * Width comes from layout, so it always fits its container. The last bar is the accent; others are glass.
 */
export const BarChart = memo(function BarChart({ data, height = 180 }: BarChartProps) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const max = Math.max(...data.map((d) => d.value), 0) || 1;
  const plotH = height - VALUE_ROW - LABEL_ROW;
  const slot = data.length > 0 ? width / data.length : 0;
  const barW = Math.min(slot * BAR_RATIO, MAX_BAR);
  const baseline = VALUE_ROW + plotH;

  return (
    <View style={[styles.box, { height }]} onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={baseline} y2={baseline} stroke={colors.hairline} strokeWidth={1} />
          {data.map((d, i) => {
            const h = Math.max((Math.max(d.value, 0) / max) * plotH, 2);
            const cx = slot * i + slot / 2;
            const isLast = i === data.length - 1;
            return (
              <Fragment key={i}>
                <Rect
                  x={cx - barW / 2}
                  y={baseline - h}
                  width={barW}
                  height={h}
                  rx={Math.min(6, barW / 2)}
                  fill={isLast ? colors.accent : colors.glassFillStrong}
                  stroke={isLast ? undefined : colors.glassBorder}
                  strokeWidth={isLast ? 0 : 1}
                />
                <SvgText
                  x={cx}
                  y={baseline - h - 6}
                  fontSize={11}
                  fontFamily={fonts.medium}
                  fill={isLast ? colors.text : colors.textSecondary}
                  textAnchor="middle"
                >
                  {formatValue(d.value)}
                </SvgText>
                <SvgText
                  x={cx}
                  y={height - 4}
                  fontSize={11}
                  fontFamily={fonts.regular}
                  fill={colors.textMuted}
                  textAnchor="middle"
                >
                  {d.label}
                </SvgText>
              </Fragment>
            );
          })}
        </Svg>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  box: {
    width: '100%',
  },
});
