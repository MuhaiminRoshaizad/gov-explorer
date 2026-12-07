import * as SplashScreen from 'expo-splash-screen';
import { useRef, useState } from 'react';
import { Image, StyleSheet, useColorScheme, View, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { LENS, SPLASH, SPLASH_UNIT } from './kantaArt';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Written by `npm run icons` from kantaArt.ts. Flattened in this order they
// are the native splash image, so the first frame matches it exactly.
const LAYERS: Record<'light' | 'dark', ImageSourcePropType[]> = {
  light: [
    require('../../../assets/opening/bars-light.png'),
    require('../../../assets/opening/lens-light.png'),
    require('../../../assets/opening/handle.png'),
    require('../../../assets/opening/glass.png'),
    require('../../../assets/opening/rim.png'),
  ],
  dark: [
    require('../../../assets/opening/bars-dark.png'),
    require('../../../assets/opening/lens-dark.png'),
    require('../../../assets/opening/handle.png'),
    require('../../../assets/opening/glass.png'),
    require('../../../assets/opening/rim.png'),
  ],
};

// Timeline in ms, counted from the moment the native splash is hidden.
const HOLD = 150;
const LIFT = 220;
const ZOOM = 620;
const SQUEEZE = 0.95;
const MIN_ZOOM = 15;
const REDUCED_FADE = 220;

function clamp01(v: number) {
  'worklet';
  return Math.min(1, Math.max(0, v));
}

// 0 until the squeeze ends, then 0 to 1 across the zoom.
function zoomProgress(t: number) {
  'worklet';
  return clamp01((t - LIFT) / ZOOM);
}

// Squeeze to 0.95 with ease-out, then dive to `to` with ease-in cubic.
function scaleAt(t: number, to: number) {
  'worklet';
  const zp = zoomProgress(t);
  if (zp > 0) return SQUEEZE + (to - SQUEEZE) * zp * zp * zp;
  const lift = clamp01(t / LIFT);
  return 1 - (1 - SQUEEZE) * (1 - (1 - lift) ** 3);
}

// The full screen with a circular hole of radius r at (cx, cy), for an even-odd fill.
function holePath(width: number, height: number, cx: number, cy: number, r: number) {
  'worklet';
  return `M0 0H${width}V${height}H0Z M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

type Size = { width: number; height: number };

type Props = { onDone: () => void };

/**
 * Takes over from the native splash with the identical frame, hides it, then
 * dives into the lens until the app fills the screen. The art is a stack of
 * pre-rendered images moved only by scale and opacity, so each frame is a
 * plain GPU composite.
 * The app is rendered underneath and shows through a hole where the glass is.
 */
export function OpeningOverlay({ onDone }: Props) {
  // The native splash follows the system appearance, not the in-app theme
  // preference, so the hand-over frame has to as well.
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  const layers = LAYERS[mode];
  const reduceMotion = useReducedMotion();
  const [size, setSize] = useState<Size | null>(null);
  const pending = useRef(layers.length);

  const t = useSharedValue(0);
  const fade = useSharedValue(1);

  // Android can report an empty first layout; draw only once the size is real.
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setSize((s) => s ?? { width, height });
  };

  // Hide the native splash only when every layer has loaded, as Expo's
  // with-splash-screen example does with its image's onLoadEnd.
  const onLayerLoaded = () => {
    pending.current -= 1;
    if (pending.current !== 0) return;
    const finish = (finished?: boolean) => {
      'worklet';
      if (finished) runOnJS(onDone)();
    };
    SplashScreen.hideAsync()
      .catch(() => {})
      .finally(() => {
        if (reduceMotion) {
          // Reanimated skips animations under Reduce Motion by default; the
          // crossfade is the reduced form, so it opts out of that.
          fade.value = withDelay(
            HOLD,
            withTiming(0, { duration: REDUCED_FADE, reduceMotion: ReduceMotion.Never }, finish),
            ReduceMotion.Never,
          );
        } else {
          const span = LIFT + ZOOM;
          t.value = withDelay(HOLD, withTiming(span, { duration: span, easing: Easing.linear }, finish));
        }
      });
  };

  // The native splash draws the 100-unit art at SPLASH_UNIT per unit, centred.
  const width = size?.width ?? 0;
  const height = size?.height ?? 0;
  const box = 100 * SPLASH_UNIT;
  const ox = (width - box) / 2;
  const oy = (height - box) / 2;
  const lx = ox + LENS.cx * SPLASH_UNIT;
  const ly = oy + LENS.cy * SPLASH_UNIT;
  const glassR = LENS.glassR * SPLASH_UNIT;
  // Zoom at least 15x, more if a screen corner is further than that from the lens.
  const corner = Math.max(
    Math.hypot(lx, ly),
    Math.hypot(width - lx, ly),
    Math.hypot(lx, height - ly),
    Math.hypot(width - lx, height - ly),
  );
  const zoomTo = Math.max(MIN_ZOOM, (corner / glassR) * 1.02);

  // React Native scales a view about its centre; the translation moves that
  // to the lens centre so the lens stays put while everything grows around it.
  const artStyle = useAnimatedStyle(() => {
    const z = scaleAt(t.value, zoomTo);
    return {
      transform: [
        { translateX: (z - 1) * (width / 2 - lx) },
        { translateY: (z - 1) * (height / 2 - ly) },
        { scale: z },
      ],
    };
  });
  const barsStyle = useAnimatedStyle(() => ({ opacity: 1 - clamp01(zoomProgress(t.value) / 0.5) }));
  // The glass contents give way to the app between 30% and 60% of the zoom.
  const lensStyle = useAnimatedStyle(() => ({ opacity: 1 - clamp01((zoomProgress(t.value) - 0.3) / 0.3) }));
  const handleStyle = useAnimatedStyle(() => ({ opacity: 1 - clamp01(zoomProgress(t.value) / 0.35) }));
  const glassStyle = useAnimatedStyle(() => ({ opacity: 1 - clamp01((zoomProgress(t.value) - 0.3) / 0.3) }));
  const rimStyle = useAnimatedStyle(() => ({ opacity: 1 - clamp01((zoomProgress(t.value) - 0.55) / 0.45) }));
  const layerStyles = [barsStyle, lensStyle, handleStyle, glassStyle, rimStyle];

  const holeProps = useAnimatedProps(() => ({
    d: holePath(width, height, lx, ly, glassR * scaleAt(t.value, zoomTo)),
  }));
  // A plain view draws on the very first frame; the SVG background can take a
  // few frames longer. It covers the hole until the glass starts to clear.
  const coverStyle = useAnimatedStyle(() => ({ opacity: zoomProgress(t.value) < 0.3 ? 1 : 0 }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  const background = SPLASH[mode].background;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]} onLayout={onLayout}>
      {size ? (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: background }, coverStyle]} />
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            {/* The static d is the first frame; animated props only arrive once the animation runs. */}
            <AnimatedPath
              animatedProps={holeProps}
              d={holePath(width, height, lx, ly, glassR)}
              fill={background}
              fillRule="evenodd"
            />
          </Svg>
          <Animated.View style={[{ position: 'absolute', left: ox, top: oy, width: box, height: box }, artStyle]}>
            {layers.map((source, i) => (
              // Opacity animates on the wrapper; the image keeps a fixed size so
              // it never falls back to its intrinsic bitmap size.
              <Animated.View key={i} style={[StyleSheet.absoluteFill, layerStyles[i]]}>
                <Image
                  source={source}
                  // Keep the full bitmap and skip Android's default 300 ms fade-in.
                  resizeMethod="scale"
                  fadeDuration={0}
                  onLoadEnd={onLayerLoaded}
                  style={{ width: box, height: box }}
                />
              </Animated.View>
            ))}
          </Animated.View>
        </>
      ) : (
        // Until the size is known, match the native splash background exactly.
        <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]} />
      )}
    </Animated.View>
  );
}
