import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Image, Platform, Text, View } from "react-native";
import {
  Button,
  SwipeDeck,
  type SwipeDeckDecision,
  type SwipeDeckItem,
} from "../../src";
import { DemoSection, DemoStatus } from "./demo";

type Stay = SwipeDeckItem & {
  place: string;
  price: string;
  image: string;
};

const photo = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=720&h=960&q=80`;

const STAYS: Stay[] = [
  {
    id: "lake-cabin",
    label: "Lake Cabin",
    place: "Lofoten, Norway",
    price: "$180 night",
    image: photo("photo-1470770841072-f978cf4d019e"),
  },
  {
    id: "studio-loft",
    label: "Studio Loft",
    place: "Lisbon, Portugal",
    price: "$95 night",
    image: photo("photo-1497366754035-f200968a6e72"),
  },
  {
    id: "concrete-house",
    label: "Concrete House",
    place: "Valencia, Spain",
    price: "$240 night",
    image: photo("photo-1511818966892-d7d671e672a2"),
  },
  {
    id: "valley-retreat",
    label: "Valley Retreat",
    place: "Dolomites, Italy",
    price: "$160 night",
    image: photo("photo-1500530855697-b586d89ba3ee"),
  },
];

// Haptics are native only; the web preview simply skips them.
const haptics = Platform.OS !== "web";

function StayCard({ stay }: { stay: Stay }) {
  return (
    <View className="flex-1">
      <Image
        source={{ uri: stay.image }}
        accessibilityIgnoresInvertColors
        className="absolute inset-0"
        resizeMode="cover"
      />
      <View className="absolute inset-x-0 bottom-0 gap-0.5 bg-black/45 px-4 pt-3 pb-4">
        <Text className="text-base font-semibold text-white">{stay.label}</Text>
        <Text className="text-xs text-white/80">
          {stay.place} · {stay.price}
        </Text>
      </View>
    </View>
  );
}

export function SwipeDeckShowcase() {
  const [decisions, setDecisions] = useState<SwipeDeckDecision[]>([]);
  const [status, setStatus] = useState("Swipe right to like, left to pass.");
  const liked = decisions.filter((d) => d.direction === "right").length;

  return (
    <DemoSection>
      <View className="flex-row items-center justify-between gap-3">
        <DemoStatus>{status}</DemoStatus>
        <Button
          size="sm"
          variant="secondary"
          disabled={decisions.length === 0}
          onPress={() => {
            setDecisions([]);
            setStatus("Deck reset.");
          }}
        >
          Reset
        </Button>
      </View>
      <SwipeDeck
        items={STAYS}
        value={decisions}
        onValueChange={setDecisions}
        className="self-center max-w-80"
        renderCard={(stay) => <StayCard stay={stay} />}
        onThresholdChange={(direction) => {
          if (haptics && direction) void Haptics.selectionAsync();
        }}
        onSwipe={(stay, direction) => {
          if (haptics) {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
          setStatus(
            direction === "right"
              ? `Liked ${stay.label}`
              : `Passed on ${stay.label}`,
          );
        }}
        onUndo={(stay) => setStatus(`Brought back ${stay.label}`)}
      />
      <Text className="text-center text-xs font-medium text-muted">
        {liked} liked of {STAYS.length}
      </Text>
    </DemoSection>
  );
}
