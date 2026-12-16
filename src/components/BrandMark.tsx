import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { t } from '@/i18n';

export const BRAND = { coral: '#F28C7A', sage: '#4F7A5F', yellow: '#F5B93E', cream: '#FBF6EC' };

export interface BrandMarkAnim {
  /** 두 사람의 머리 */
  heads: Animated.Value;
  /** 서로를 안는 팔(하트) */
  hearts: Animated.Value;
  /** 가운데 아이 */
  child: Animated.Value;
}

/**
 * 같이돌봄 로고를 도형으로 그린다 (엄마=코랄, 아빠=세이지, 아이=옐로).
 * assets/brand/gatjidolbom-logo.svg 의 1024 좌표를 비율로 옮겼다. anim 이 없으면 완성된 정적 로고.
 */
export function BrandMark({ size, anim }: { size: number; anim?: BrandMarkAnim }) {
  const k = size / 1024;
  const hs = 860 * k; // 하트 글리프 크기
  const hx = 512 * k - hs / 2;
  const hy = 300 * k;
  const fade = (v?: Animated.Value) => (v ? { opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }) } : null);
  const pop = (v: Animated.Value | undefined, from: number, dy: number) =>
    v ? { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) }] } : null;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={t('common.logoA11y')} accessible>
      <Animated.View style={[StyleSheet.absoluteFill, fade(anim?.hearts), pop(anim?.hearts, 0.7, 6 * k)]} pointerEvents="none">
        <View style={{ position: 'absolute', left: hx, top: hy, width: hs / 2, height: hs, overflow: 'hidden' }}>
          <Ionicons name="heart" size={hs} color={BRAND.coral} style={{ width: hs, height: hs }} />
        </View>
        <View style={{ position: 'absolute', left: hx + hs / 2, top: hy, width: hs / 2, height: hs, overflow: 'hidden' }}>
          <Ionicons name="heart" size={hs} color={BRAND.sage} style={{ width: hs, height: hs, marginLeft: -hs / 2 }} />
        </View>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, fade(anim?.heads), pop(anim?.heads, 0.5, -14 * k)]} pointerEvents="none">
        <View style={[styles.dot, { left: 250 * k, top: 128 * k, width: 188 * k, height: 188 * k, backgroundColor: BRAND.coral }]} />
        <View style={[styles.dot, { left: 586 * k, top: 128 * k, width: 188 * k, height: 188 * k, backgroundColor: BRAND.sage }]} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, fade(anim?.child), pop(anim?.child, 0.6, 40 * k)]} pointerEvents="none">
        <View style={[styles.dot, { left: 458 * k, top: 502 * k, width: 108 * k, height: 108 * k, backgroundColor: BRAND.yellow }]} />
        <View style={{ position: 'absolute', left: 460 * k, top: 618 * k, width: 104 * k, height: 112 * k, borderRadius: 52 * k, backgroundColor: BRAND.yellow }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ dot: { position: 'absolute', borderRadius: 999 } });
