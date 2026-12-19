import { useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ImageViewer, type ImageViewerImage } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const photo = (id: string, width: number, height: number) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&h=${height}&q=80`;

// Mixed shapes, so opening shows the crop growing into the whole photo.
const PHOTOS: ImageViewerImage[] = [
  {
    id: "lake",
    source: { uri: photo("photo-1470770841072-f978cf4d019e", 1200, 800) },
    width: 1200,
    height: 800,
    alt: "A lakeside cabin beneath mountains",
  },
  {
    id: "valley",
    source: { uri: photo("photo-1500530855697-b586d89ba3ee", 900, 1200) },
    width: 900,
    height: 1200,
    alt: "A road through a red rock valley",
  },
  {
    id: "tower",
    source: { uri: photo("photo-1511818966892-d7d671e672a2", 900, 1350) },
    width: 900,
    height: 1350,
    alt: "A glass tower against a cloudy sky",
  },
  {
    id: "studio",
    source: { uri: photo("photo-1497366754035-f200968a6e72", 1200, 800) },
    width: 1200,
    height: 800,
    alt: "A bright studio with glass walls",
  },
  {
    id: "forest",
    source: { uri: photo("photo-1441974231531-c6227db76b6e", 1000, 1000) },
    width: 1000,
    height: 1000,
    alt: "Sunlight through a green forest",
  },
  {
    id: "coast",
    source: { uri: photo("photo-1507525428034-b723cf961d3e", 1200, 800) },
    width: 1200,
    height: 800,
    alt: "A calm beach at low tide",
  },
];

export function ImageViewerShowcase() {
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState(
    "Tap a photo, then pinch, swipe or pull it.",
  );

  return (
    <DemoSection>
      <DemoStatus>{status}</DemoStatus>
      <ImageViewer
        images={PHOTOS}
        topInset={insets.top}
        bottomInset={insets.bottom}
        onOpenChange={(index) =>
          setStatus(
            index === null
              ? "Closed."
              : `Opened photo ${index + 1} of ${PHOTOS.length}.`,
          )
        }
      />
    </DemoSection>
  );
}
