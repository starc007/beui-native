import { type ComponentType, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  initialWindowMetrics,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useResolveClassNames } from "uniwind";
import {
  BottomSheet,
  BottomSheetHeader,
  BottomSheetScrollView,
  Button,
  type IconProps,
  useBottomSheet,
} from "../../src";
import { DemoSection, DemoStatus } from "./demo";
import {
  ArrowUpIcon,
  BellIcon,
  BookmarkIcon,
  FlagIcon,
  LinkIcon,
  ShareIcon,
} from "./icons";

// The device's own inset: inside a tab screen, useSafeAreaInsets also counts
// the tab bar, which the sheet covers.
const BOTTOM = initialWindowMetrics?.insets.bottom ?? 0;

const PLACES = [
  "Blue Bottle, Hayes Valley",
  "Sightglass, SoMa",
  "Ritual, Valencia St",
  "Four Barrel, Mission",
  "Philz, 24th St",
  "Saint Frank, Russian Hill",
  "Andytown, Outer Sunset",
  "Réveille, North Beach",
  "Linea, Mission",
  "Equator, Fort Mason",
  "Flywheel, Haight",
  "Wrecking Ball, Cow Hollow",
  "Coffee Movement, Chinatown",
  "Jane, Fillmore",
  "Home, Inner Richmond",
  "Snowbird, Bernal Heights",
  "Cafe Reveille, Mission Bay",
  "Paper Son, Excelsior",
];

function ActionRow({
  icon: Icon,
  label,
  destructive,
}: {
  icon: ComponentType<IconProps>;
  label: string;
  destructive?: boolean;
}) {
  const { close } = useBottomSheet();
  const { color: foreground } = useResolveClassNames("text-foreground");
  const { color: danger } = useResolveClassNames("text-destructive");
  return (
    <Pressable
      accessibilityRole="button"
      onPress={close}
      className="min-h-12 flex-row items-center gap-3 rounded-2xl px-3 active:bg-foreground/5"
    >
      <View className="h-9 w-9 items-center justify-center rounded-full bg-foreground/5">
        <Icon size={18} color={destructive ? danger : foreground} />
      </View>
      <Text
        className={`text-base ${destructive ? "text-destructive" : "text-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function FitDemo() {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  return (
    <DemoSection title="Fits its content">
      <DemoStatus>
        Sized to what's inside. Show more and it grows from the top edge.
      </DemoStatus>
      <Button size="lg" className="self-center" onPress={() => setOpen(true)}>
        Share post
      </Button>
      <BottomSheet
        open={open}
        onClose={() => {
          setOpen(false);
          setMore(false);
        }}
        bottomInset={BOTTOM}
        accessibilityLabel="Share post"
      >
        <BottomSheetHeader title="Share post" />
        <View className="gap-1 px-3">
          <ActionRow icon={ShareIcon} label="Share to…" />
          <ActionRow icon={LinkIcon} label="Copy link" />
          <ActionRow icon={BookmarkIcon} label="Save" />
          {more ? (
            <>
              <ActionRow icon={BellIcon} label="Turn on notifications" />
              <ActionRow icon={FlagIcon} label="Report" destructive />
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setMore(true)}
              className="min-h-12 items-center justify-center"
            >
              <Text className="text-sm font-medium text-muted">Show more</Text>
            </Pressable>
          )}
        </View>
      </BottomSheet>
    </DemoSection>
  );
}

function FloatingDemo() {
  const [open, setOpen] = useState(false);
  return (
    <DemoSection title="Floating">
      <DemoStatus>
        A card inset from the edges, with every corner rounded.
      </DemoStatus>
      <Button size="lg" className="self-center" onPress={() => setOpen(true)}>
        Post options
      </Button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        floating
        bottomInset={BOTTOM}
        accessibilityLabel="Post options"
      >
        <BottomSheetHeader title="Post options" />
        <View className="gap-1 px-3 pb-3">
          <ActionRow icon={LinkIcon} label="Copy link" />
          <ActionRow icon={BookmarkIcon} label="Save" />
          <ActionRow icon={FlagIcon} label="Report" destructive />
        </View>
      </BottomSheet>
    </DemoSection>
  );
}

function SnapDemo() {
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState(-1);
  const insets = useSafeAreaInsets();
  return (
    <DemoSection title="Snap points">
      <DemoStatus>
        {snap === -1
          ? "Opens halfway. Drag up for the full list, then scroll it."
          : snap === 0
            ? "Resting halfway."
            : "Fully open. Scroll to the top, then pull down."}
      </DemoStatus>
      <Button
        size="lg"
        variant="secondary"
        className="self-center"
        onPress={() => setOpen(true)}
      >
        Nearby places
      </Button>
      <BottomSheet
        open={open}
        onClose={() => {
          setOpen(false);
          setSnap(-1);
        }}
        snapPoints={["50%", "100%"]}
        onSnapChange={setSnap}
        topInset={insets.top}
        bottomInset={BOTTOM}
        accessibilityLabel="Nearby places"
      >
        <BottomSheetHeader
          title="Nearby places"
          description={`${PLACES.length} coffee spots`}
        />
        <BottomSheetScrollView contentContainerClassName="px-5 pb-4">
          {PLACES.map((place, index) => (
            <View
              key={place}
              className="min-h-14 flex-row items-center justify-between border-b border-border"
            >
              <Text className="text-base text-foreground">{place}</Text>
              <Text className="text-sm text-muted">
                {(0.2 + index * 0.15).toFixed(1)} km
              </Text>
            </View>
          ))}
        </BottomSheetScrollView>
      </BottomSheet>
    </DemoSection>
  );
}

function FooterDemo() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [notes, setNotes] = useState([
    "Bring the charger",
    "Book a table for 4",
  ]);
  const { color: onPrimary } = useResolveClassNames("text-on-primary");
  const { color: placeholder } = useResolveClassNames("text-muted");
  const insets = useSafeAreaInsets();

  const add = () => {
    const note = draft.trim();
    if (!note) return;
    setNotes((previous) => [...previous, note]);
    setDraft("");
  };

  return (
    <DemoSection title="Footer and keyboard">
      <DemoStatus>
        The field stays pinned to the bottom and rides up with the keyboard.
      </DemoStatus>
      <Button
        size="lg"
        variant="secondary"
        className="self-center"
        onPress={() => setOpen(true)}
      >
        Trip notes
      </Button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        snapPoints={["60%"]}
        topInset={insets.top}
        bottomInset={BOTTOM}
        accessibilityLabel="Trip notes"
        footer={
          <View className="flex-row items-center gap-2 pb-2">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={add}
              placeholder="Add a note"
              placeholderTextColor={placeholder}
              returnKeyType="done"
              accessibilityLabel="New note"
              className="min-h-11 flex-1 rounded-full bg-foreground/5 px-4 text-base text-foreground"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add note"
              disabled={!draft.trim()}
              onPress={add}
              className={`h-11 w-11 items-center justify-center rounded-full bg-primary ${draft.trim() ? "" : "opacity-40"}`}
            >
              <ArrowUpIcon size={18} color={onPrimary} />
            </Pressable>
          </View>
        }
      >
        <BottomSheetHeader title="Trip notes" />
        <BottomSheetScrollView contentContainerClassName="gap-2 px-5 pb-4">
          {notes.map((note, index) => (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: notes can repeat.
              key={index}
              className="rounded-2xl border border-border px-4 py-3"
            >
              <Text className="text-base text-foreground">{note}</Text>
            </View>
          ))}
        </BottomSheetScrollView>
      </BottomSheet>
    </DemoSection>
  );
}

export function BottomSheetShowcase() {
  return (
    <View className="gap-10">
      <FitDemo />
      <FloatingDemo />
      <SnapDemo />
      <FooterDemo />
    </View>
  );
}
