import { useCallback, useEffect, useRef, useState } from "react";
import {
  type AccessibilityActionEvent,
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useReducedMotionPreference } from "../../hooks/use-reduced-motion";
import { Overlay } from "../../primitives/overlay";
import { EASE_OUT, motion } from "../../styles/motion";

export type ImageViewerImage = {
  /** Unique key for the image. */
  id: string;
  source: ImageSourcePropType;
  /** Spoken description of the image. */
  alt: string;
  /** Natural size. Read from the image when left out. */
  width?: number;
  height?: number;
};

export type ImageViewerLabels = {
  /** `{index}` and `{count}` are filled in. */
  counter: string;
  close: string;
  /** Read on each thumbnail. */
  open: string;
};

export const imageViewerLabels: ImageViewerLabels = {
  counter: "{index} of {count}",
  close: "Close",
  open: "Opens the image full screen",
};

export type ImageViewerProps = Omit<ViewProps, "children"> & {
  images: ImageViewerImage[];
  /** Thumbnails per row. Defaults to 3. */
  columns?: number;
  /** Space between thumbnails in points. Defaults to 6. */
  gap?: number;
  /** Width over height of each thumbnail. Defaults to 1. */
  thumbnailAspectRatio?: number;
  /** Corner radius of the thumbnails, which the open image unrounds from. Defaults to 12. */
  thumbnailRadius?: number;
  /** Called with the image's index when the viewer opens, and null once it has closed. */
  onOpenChange?: (index: number | null) => void;
  /** Called as the viewer pages to another image. */
  onIndexChange?: (index: number) => void;
  /** Keeps the counter and close button clear of the status bar. Default: 0. */
  topInset?: number;
  /** Keeps the viewer's bottom edge clear of the home indicator. Default: 0. */
  bottomInset?: number;
  /** Opens and closes with a fade, independently of the system preference. */
  disableAnimation?: boolean;
  labels?: Partial<ImageViewerLabels>;
  className?: string;
  thumbnailClassName?: string;
};

type Rect = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };

const PAGE_GAP = 20;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
// A tap that moves further than this is a drag.
const TAP_SLOP = 10;
// A page turns past this share of the width, or on a flick.
const PAGE_RATIO = 0.25;
const PAGE_VELOCITY = 500;
// A vertical pull this far, or this fast, closes the viewer.
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;
const CLOSE = { duration: 260, easing: EASE_OUT };
const FADE = { duration: 160, easing: EASE_OUT };
const SETTLE = motion.layout;
// Tops the 36-point close button up to a 44-point touch area.
const HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 };

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

function fit(size: Size | undefined, width: number, height: number): Rect {
  if (!size?.width || !size.height) {
    return { x: 0, y: (height - width) / 2, width, height: width };
  }
  const scale = Math.min(width / size.width, height / size.height);
  const w = size.width * scale;
  const h = size.height * scale;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

function useNaturalSizes(images: ImageViewerImage[]) {
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const key = images.map((image) => image.id).join("\n");
  useEffect(() => {
    let active = true;
    for (const image of images) {
      if (image.width && image.height) continue;
      const done = (width: number, height: number) => {
        if (active)
          setSizes((current) => ({
            ...current,
            [image.id]: { width, height },
          }));
      };
      const source = image.source;
      if (typeof source === "number") {
        const asset = Image.resolveAssetSource(source);
        if (asset?.width && asset.height) done(asset.width, asset.height);
      } else if (source && !Array.isArray(source)) {
        const uri = (source as { uri?: string }).uri;
        if (uri) Image.getSize(uri, done, () => {});
      }
    }
    return () => {
      active = false;
    };
  }, [key]);
  return (image: ImageViewerImage): Size | undefined =>
    image.width && image.height
      ? { width: image.width, height: image.height }
      : sizes[image.id];
}

/**
 * A grid of thumbnails that open into a full-screen viewer. The tapped photo
 * grows out of its thumbnail; pinch, double tap or pan to zoom, swipe across
 * to page, and pull it away to close it back into its place.
 */
export function ImageViewer({
  images,
  columns = 3,
  gap = 6,
  thumbnailAspectRatio = 1,
  thumbnailRadius = 12,
  onOpenChange,
  onIndexChange,
  topInset = 0,
  bottomInset = 0,
  disableAnimation = false,
  labels,
  className = "",
  thumbnailClassName = "",
  ...props
}: ImageViewerProps) {
  const text = { ...imageViewerLabels, ...labels };
  const reducedMotion = useReducedMotionPreference();
  const animate = !reducedMotion && !disableAnimation;
  const sizeOf = useNaturalSizes(images);

  const [gridWidth, setGridWidth] = useState(0);
  const [viewer, setViewer] = useState<{ index: number; from: Rect } | null>(
    null,
  );
  const [current, setCurrent] = useState(0);
  const thumbs = useRef(new Map<string, ViewInstance>());

  const measureThumb = useCallback(
    (index: number, done: (rect: Rect | null) => void) => {
      const image = images[index];
      const node = image ? thumbs.current.get(image.id) : undefined;
      if (!node) {
        done(null);
        return;
      }
      node.measureInWindow((x, y, width, height) =>
        done(width > 0 ? { x, y, width, height } : null),
      );
    },
    [images],
  );

  const open = (index: number) => {
    if (viewer) return;
    measureThumb(index, (rect) => {
      setCurrent(index);
      setViewer({
        index,
        from: rect ?? { x: 0, y: 0, width: 0, height: 0 },
      });
      onOpenChange?.(index);
    });
  };

  const cell = gridWidth > 0 ? (gridWidth - gap * (columns - 1)) / columns : 0;

  return (
    <View
      className={`w-full flex-row flex-wrap ${className}`}
      style={{ gap }}
      onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
      {...props}
    >
      {cell > 0
        ? images.map((image, index) => (
            <Thumbnail
              key={image.id}
              image={image}
              size={cell}
              aspectRatio={thumbnailAspectRatio}
              radius={thumbnailRadius}
              // The open image stands in for its thumbnail.
              hidden={viewer !== null && current === index}
              hint={text.open}
              className={thumbnailClassName}
              onRef={(node) => {
                if (node) thumbs.current.set(image.id, node);
                else thumbs.current.delete(image.id);
              }}
              onPress={() => open(index)}
            />
          ))
        : null}
      {viewer ? (
        <Viewer
          images={images}
          initialIndex={viewer.index}
          from={viewer.from}
          sizeOf={sizeOf}
          radius={thumbnailRadius}
          topInset={topInset}
          bottomInset={bottomInset}
          animate={animate}
          text={text}
          measureThumb={measureThumb}
          onIndexChange={(index) => {
            setCurrent(index);
            onIndexChange?.(index);
          }}
          onClosed={() => {
            setViewer(null);
            onOpenChange?.(null);
          }}
        />
      ) : null}
    </View>
  );
}

function Thumbnail({
  image,
  size,
  aspectRatio,
  radius,
  hidden,
  hint,
  className,
  onRef,
  onPress,
}: {
  image: ImageViewerImage;
  size: number;
  aspectRatio: number;
  radius: number;
  hidden: boolean;
  hint: string;
  className: string;
  onRef: (node: ViewInstance | null) => void;
  onPress: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      ref={onRef}
      accessibilityRole="imagebutton"
      accessibilityLabel={image.alt}
      accessibilityHint={hint}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      className={`overflow-hidden bg-foreground/5 ${className}`}
      style={{
        width: size,
        height: size / aspectRatio,
        borderRadius: radius,
        opacity: hidden ? 0 : pressed ? 0.85 : 1,
      }}
    >
      <Image
        source={image.source}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
        style={StyleSheet.absoluteFill}
      />
    </Pressable>
  );
}

type ViewerProps = {
  images: ImageViewerImage[];
  initialIndex: number;
  from: Rect;
  sizeOf: (image: ImageViewerImage) => Size | undefined;
  radius: number;
  topInset: number;
  bottomInset: number;
  animate: boolean;
  text: ImageViewerLabels;
  measureThumb: (index: number, done: (rect: Rect | null) => void) => void;
  onIndexChange: (index: number) => void;
  onClosed: () => void;
};

function Viewer({
  images,
  initialIndex,
  from,
  sizeOf,
  radius,
  topInset,
  bottomInset,
  animate,
  text,
  measureThumb,
  onIndexChange,
  onClosed,
}: ViewerProps) {
  const window = useWindowDimensions();
  const W = window.width;
  const H = window.height;
  const area = H - bottomInset;
  const step = W + PAGE_GAP;
  const [index, setIndex] = useState(initialIndex);
  const closing = useRef(false);
  // The hidden counter and close button stop taking touches.
  const [chromeShown, setChromeShown] = useState(true);

  const fitted = (i: number) => {
    const image = images[i];
    return fit(image ? sizeOf(image) : undefined, W, area);
  };
  const target = fitted(index);

  // 0 at the thumbnail, 1 fully open.
  const progress = useSharedValue(0);
  // The thumbnail the open image grows from and shrinks back into.
  const fromX = useSharedValue(from.x);
  const fromY = useSharedValue(from.y);
  const fromW = useSharedValue(from.width);
  const fromH = useSharedValue(from.height);
  // Where the current image sits open, before zoom and pull.
  const openX = useSharedValue(target.x);
  const openY = useSharedValue(target.y);
  const openW = useSharedValue(target.width);
  const openH = useSharedValue(target.height);
  const page = useSharedValue(-initialIndex * step);
  const pageIndex = useSharedValue(initialIndex);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const chrome = useSharedValue(1);
  // How dark the backdrop and how visible the chrome stay once a pull is
  // baked into the close.
  const dim = useSharedValue(1);
  const fade = useSharedValue(1);
  // Set once the close starts; gestures stop then.
  const shut = useSharedValue(false);

  // How far a pull has gone, from 0 to 1.
  const pullAmount = useCallback(() => {
    "worklet";
    return Math.min(1, Math.abs(dragY.value) / (H * 0.5));
  }, [H, dragY]);

  // Pinch and pan starting points.
  const startScale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const focalX = useSharedValue(0);
  const focalY = useSharedValue(0);
  const mode = useSharedValue<"none" | "page" | "pull" | "pan">("none");

  useEffect(() => {
    progress.value = animate
      ? withSpring(1, motion.layout)
      : withTiming(1, FADE);
  }, []);

  // A late natural size, or a new page, moves where the image sits open.
  useEffect(() => {
    if (closing.current) return;
    openX.value = target.x;
    openY.value = target.y;
    openW.value = target.width;
    openH.value = target.height;
  }, [
    openH,
    openW,
    openX,
    openY,
    target.x,
    target.y,
    target.width,
    target.height,
  ]);

  const settlePage = useCallback(
    (next: number) => {
      setIndex(next);
      onIndexChange(next);
    },
    [onIndexChange],
  );

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    shut.value = true;
    measureThumb(pageIndex.value, (rect) => {
      const finish = () => onClosed();
      if (!rect || !animate) {
        progress.value = withTiming(0, FADE, (done) => {
          if (done) scheduleOnRN(finish);
        });
        return;
      }
      // Bake the zoom and the pull into where the close starts, so the
      // image shrinks home from exactly where it is drawn.
      const s = scale.value;
      const pull = 1 - Math.min(0.4, Math.abs(dragY.value) / (area * 2));
      // Keep the backdrop as light as the pull left it.
      dim.value = 1 - pullAmount() * 0.85;
      fade.value = 1 - Math.min(1, pullAmount() * 2);
      const cx = openX.value + openW.value / 2;
      const cy = openY.value + openH.value / 2;
      const zx = W / 2 + (cx - W / 2) * s + tx.value;
      const zy = area / 2 + (cy - area / 2) * s + ty.value;
      const w = openW.value * s * pull;
      const h = openH.value * s * pull;
      const dx = W / 2 + (zx - W / 2) * pull + dragX.value;
      const dy = area / 2 + (zy - area / 2) * pull + dragY.value;
      cancelAnimation(scale);
      cancelAnimation(tx);
      cancelAnimation(ty);
      scale.value = 1;
      tx.value = 0;
      ty.value = 0;
      dragX.value = 0;
      dragY.value = 0;
      openX.value = dx - w / 2;
      openY.value = dy - h / 2;
      openW.value = w;
      openH.value = h;
      fromX.value = rect.x;
      fromY.value = rect.y;
      fromW.value = rect.width;
      fromH.value = rect.height;
      progress.value = withTiming(0, CLOSE, (done) => {
        if (done) scheduleOnRN(finish);
      });
    });
  }, [
    H,
    W,
    animate,
    area,
    dim,
    dragX,
    dragY,
    fade,
    fromH,
    fromW,
    fromX,
    fromY,
    measureThumb,
    onClosed,
    openH,
    openW,
    openX,
    openY,
    pageIndex,
    progress,
    pullAmount,
    scale,
    tx,
    ty,
  ]);

  const count = images.length;

  const goTo = (next: number) => {
    if (next < 0 || next >= count || next === pageIndex.value) return;
    pageIndex.value = next;
    scale.value = 1;
    tx.value = 0;
    ty.value = 0;
    page.value = animate
      ? withTiming(-next * step, { duration: 280, easing: EASE_OUT })
      : -next * step;
    settlePage(next);
  };

  // How far a zoomed image may pan before it shows an edge.
  const bounds = () => {
    "worklet";
    const s = scale.value;
    return {
      x: Math.max(0, (openW.value * s - W) / 2),
      y: Math.max(0, (openH.value * s - area) / 2),
    };
  };

  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(8)
    .onStart((event) => {
      if (shut.value) {
        mode.value = "none";
        return;
      }
      cancelAnimation(tx);
      cancelAnimation(ty);
      cancelAnimation(page);
      if (scale.value > 1.01) {
        mode.value = "pan";
        startX.value = tx.value;
        startY.value = ty.value;
      } else if (Math.abs(event.translationX) > Math.abs(event.translationY)) {
        mode.value = "page";
        startX.value = page.value;
      } else {
        mode.value = "pull";
      }
    })
    .onUpdate((event) => {
      if (mode.value === "pan") {
        const edge = bounds();
        const x = startX.value + event.translationX;
        const y = startY.value + event.translationY;
        // Past an edge the image gives a little, then stops.
        tx.value =
          Math.abs(x) > edge.x
            ? Math.sign(x) * (edge.x + (Math.abs(x) - edge.x) * 0.3)
            : x;
        ty.value =
          Math.abs(y) > edge.y
            ? Math.sign(y) * (edge.y + (Math.abs(y) - edge.y) * 0.3)
            : y;
      } else if (mode.value === "page") {
        const atStart = pageIndex.value === 0 && event.translationX > 0;
        const atEnd = pageIndex.value === count - 1 && event.translationX < 0;
        page.value =
          startX.value + event.translationX * (atStart || atEnd ? 0.35 : 1);
      } else if (mode.value === "pull") {
        dragX.value = event.translationX;
        dragY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (mode.value === "pan") {
        const edge = bounds();
        tx.value = withDecay({
          velocity: event.velocityX,
          clamp: [-edge.x, edge.x],
        });
        ty.value = withDecay({
          velocity: event.velocityY,
          clamp: [-edge.y, edge.y],
        });
      } else if (mode.value === "page") {
        const moved = event.translationX;
        let next = pageIndex.value;
        if (moved < -W * PAGE_RATIO || event.velocityX < -PAGE_VELOCITY)
          next += 1;
        else if (moved > W * PAGE_RATIO || event.velocityX > PAGE_VELOCITY)
          next -= 1;
        next = Math.max(0, Math.min(count - 1, next));
        page.value = withSpring(-next * step, {
          ...motion.glide,
          velocity: event.velocityX,
        });
        if (next !== pageIndex.value) {
          pageIndex.value = next;
          scheduleOnRN(settlePage, next);
        }
      } else if (mode.value === "pull") {
        if (
          Math.abs(event.translationY) > DISMISS_DISTANCE ||
          Math.abs(event.velocityY) > DISMISS_VELOCITY
        ) {
          scheduleOnRN(close);
        } else {
          dragX.value = withSpring(0, SETTLE);
          dragY.value = withSpring(0, SETTLE);
        }
      }
      mode.value = "none";
    });

  const pinch = Gesture.Pinch()
    .onStart((event) => {
      cancelAnimation(tx);
      cancelAnimation(ty);
      startScale.value = scale.value;
      startX.value = tx.value;
      startY.value = ty.value;
      focalX.value = event.focalX - W / 2;
      focalY.value = event.focalY - area / 2;
    })
    .onUpdate((event) => {
      if (shut.value) return;
      const raw = startScale.value * event.scale;
      // Below 1 and above the cap the pinch resists instead of stopping dead.
      const s =
        raw < 1
          ? 1 - (1 - raw) * 0.4
          : raw > MAX_SCALE
            ? MAX_SCALE + (raw - MAX_SCALE) * 0.2
            : raw;
      const ratio = s / startScale.value;
      const fx = event.focalX - W / 2;
      const fy = event.focalY - area / 2;
      // The point under the fingers stays under them, and moving both
      // fingers pans.
      tx.value = fx - (focalX.value - startX.value) * ratio;
      ty.value = fy - (focalY.value - startY.value) * ratio;
      scale.value = s;
    })
    .onEnd(() => {
      if (shut.value) return;
      if (scale.value <= 1) {
        scale.value = withSpring(1, SETTLE);
        tx.value = withSpring(0, SETTLE);
        ty.value = withSpring(0, SETTLE);
        return;
      }
      const s = Math.min(MAX_SCALE, scale.value);
      scale.value = withSpring(s, SETTLE);
      const edgeX = Math.max(0, (openW.value * s - W) / 2);
      const edgeY = Math.max(0, (openH.value * s - area) / 2);
      tx.value = withSpring(
        Math.max(-edgeX, Math.min(edgeX, tx.value)),
        SETTLE,
      );
      ty.value = withSpring(
        Math.max(-edgeY, Math.min(edgeY, ty.value)),
        SETTLE,
      );
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDistance(TAP_SLOP)
    .onEnd((event) => {
      if (shut.value) return;
      if (scale.value > 1.01) {
        scale.value = withSpring(1, SETTLE);
        tx.value = withSpring(0, SETTLE);
        ty.value = withSpring(0, SETTLE);
        return;
      }
      const s = DOUBLE_TAP_SCALE;
      const edgeX = Math.max(0, (openW.value * s - W) / 2);
      const edgeY = Math.max(0, (openH.value * s - area) / 2);
      const fx = event.x - W / 2;
      const fy = event.y - area / 2;
      scale.value = withSpring(s, SETTLE);
      tx.value = withSpring(
        Math.max(-edgeX, Math.min(edgeX, -fx * (s - 1))),
        SETTLE,
      );
      ty.value = withSpring(
        Math.max(-edgeY, Math.min(edgeY, -fy * (s - 1))),
        SETTLE,
      );
    });

  const singleTap = Gesture.Tap()
    .maxDistance(TAP_SLOP)
    .onEnd(() => {
      const show = chrome.value <= 0.5;
      chrome.value = withTiming(show ? 1 : 0, FADE);
      scheduleOnRN(setChromeShown, show);
    });

  const gesture = Gesture.Simultaneous(
    pinch,
    pan,
    Gesture.Exclusive(doubleTap, singleTap),
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * dim.value * (1 - pullAmount() * 0.85),
  }));
  const chromeStyle = useAnimatedStyle(() => ({
    opacity:
      Math.max(0, progress.value * 2 - 1) *
      chrome.value *
      fade.value *
      Math.max(0, 1 - pullAmount() * 2),
  }));

  const visible = [index - 1, index, index + 1].filter(
    (i) => i >= 0 && i < count,
  );

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === "increment") goTo(index + 1);
    else if (name === "decrement") goTo(index - 1);
    else if (name === "escape") close();
  };

  return (
    <Overlay onRequestClose={close}>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}
      />
      <GestureDetector gesture={gesture}>
        <View
          style={[StyleSheet.absoluteFill, { bottom: bottomInset }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={images[index]?.alt}
          accessibilityValue={{
            text: fill(text.counter, { index: index + 1, count }),
          }}
          accessibilityActions={[
            { name: "increment" },
            { name: "decrement" },
            { name: "escape" },
          ]}
          onAccessibilityAction={onAccessibilityAction}
          onAccessibilityEscape={close}
        >
          {visible.map((i) => {
            const image = images[i];
            if (!image) return null;
            return (
              <Slide
                key={image.id}
                image={image}
                position={i * step}
                isCurrent={i === index}
                rest={fitted(i)}
                radius={radius}
                width={W}
                height={area}
                animate={animate}
                page={page}
                progress={progress}
                from={[fromX, fromY, fromW, fromH]}
                open={[openX, openY, openW, openH]}
                zoom={[scale, tx, ty]}
                drag={[dragX, dragY]}
              />
            );
          })}
        </View>
      </GestureDetector>
      <Animated.View
        pointerEvents={chromeShown ? "box-none" : "none"}
        style={[styles.chrome, { top: topInset + 8 }, chromeStyle]}
      >
        <View pointerEvents="none" style={styles.counter}>
          <Text
            accessibilityLiveRegion="polite"
            className="rounded-full bg-black/45 px-3 py-1 text-sm font-medium text-white"
            style={styles.counterText}
          >
            {fill(text.counter, { index: index + 1, count })}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text.close}
          hitSlop={HIT_SLOP}
          onPress={close}
          className="h-9 w-9 items-center justify-center rounded-full bg-black/45"
        >
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path
              d="M18 6 6 18M6 6l12 12"
              stroke="#fff"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
        </Pressable>
      </Animated.View>
    </Overlay>
  );
}

type Quad = [
  SharedValue<number>,
  SharedValue<number>,
  SharedValue<number>,
  SharedValue<number>,
];

function Slide({
  image,
  position,
  isCurrent,
  rest,
  radius,
  width,
  height,
  animate,
  page,
  progress,
  from,
  open,
  zoom,
  drag,
}: {
  image: ImageViewerImage;
  position: number;
  isCurrent: boolean;
  rest: Rect;
  radius: number;
  width: number;
  height: number;
  animate: boolean;
  page: SharedValue<number>;
  progress: SharedValue<number>;
  from: Quad;
  open: Quad;
  zoom: [SharedValue<number>, SharedValue<number>, SharedValue<number>];
  drag: [SharedValue<number>, SharedValue<number>];
}) {
  const [fromX, fromY, fromW, fromH] = from;
  const [openX, openY, openW, openH] = open;
  const [scale, tx, ty] = zoom;
  const [dragX, dragY] = drag;

  // The page, and for the current image the pull that closes it.
  const slideStyle = useAnimatedStyle(() => {
    if (!isCurrent)
      return { transform: [{ translateX: position + page.value }] };
    const pull = 1 - Math.min(0.4, Math.abs(dragY.value) / (height * 2));
    return {
      transform: [
        { translateX: position + page.value + dragX.value },
        { translateY: dragY.value },
        { scale: pull },
      ],
    };
  });

  const zoomStyle = useAnimatedStyle(() =>
    isCurrent
      ? {
          transform: [
            { translateX: tx.value },
            { translateY: ty.value },
            { scale: scale.value },
          ],
        }
      : { transform: [] },
  );

  // The current image travels between its thumbnail and its open place; the
  // clip's corners straighten as it grows.
  const clipStyle = useAnimatedStyle(() => {
    if (!isCurrent) {
      return {
        left: rest.x,
        top: rest.y,
        width: rest.width,
        height: rest.height,
        borderRadius: 0,
        opacity: 1,
      };
    }
    const p = progress.value;
    if (!animate || fromW.value === 0) {
      return {
        left: openX.value,
        top: openY.value,
        width: openW.value,
        height: openH.value,
        borderRadius: 0,
        opacity: Math.min(1, p),
      };
    }
    const lerp = (a: number, b: number) => a + (b - a) * p;
    return {
      left: lerp(fromX.value, openX.value),
      top: lerp(fromY.value, openY.value),
      width: Math.max(1, lerp(fromW.value, openW.value)),
      height: Math.max(1, lerp(fromH.value, openH.value)),
      borderRadius: radius * Math.max(0, 1 - p),
      opacity: 1,
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.slide, { width, height }, slideStyle]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, zoomStyle]}>
        <Animated.View style={[styles.clip, clipStyle]}>
          <Image
            source={image.source}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "#000" },
  slide: { position: "absolute", left: 0, top: 0 },
  clip: { position: "absolute", overflow: "hidden" },
  chrome: {
    position: "absolute",
    left: 16,
    right: 16,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  counter: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  counterText: { overflow: "hidden", fontVariant: ["tabular-nums"] },
});
