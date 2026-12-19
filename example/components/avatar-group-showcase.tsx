import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { AvatarGroup, type AvatarGroupMember } from "../../src";
import { DemoSection, DemoStatus } from "./demo";

const haptics = Platform.OS !== "web";
// The device's own inset: the sheet covers the tab bar.
const BOTTOM = initialWindowMetrics?.insets.bottom ?? 0;
const TOP = initialWindowMetrics?.insets.top ?? 0;

const photo = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=128&h=128&q=80`;

const MEMBERS: AvatarGroupMember[] = [
  { id: "maya", name: "Maya Chen", src: photo("1494790108377-be9c29b29330") },
  { id: "leo", name: "Leo Hart", src: photo("1507003211169-0a1dd7228f2d") },
  { id: "ines", name: "Ines Duarte", src: photo("1438761681033-6461ffad8d80") },
  { id: "sam", name: "Sam Okafor", src: photo("1500648767791-00dcc994a43e") },
  { id: "noah", name: "Noah Berg", src: photo("1472099645785-5658abf4ff4e") },
  { id: "aria", name: "Aria Patel" },
  { id: "zoe", name: "Zoe Laurent", src: photo("1534528741775-53994a69daeb") },
  { id: "kai", name: "Kai Moreno" },
  { id: "lena", name: "Lena Fischer", src: photo("1544005313-94ddf0286df2") },
  { id: "omar", name: "Omar Haddad", src: photo("1506794778202-cad84cf45f1d") },
];

function tick(member: AvatarGroupMember | null) {
  if (haptics && member) void Haptics.selectionAsync();
}

export function AvatarGroupShowcase() {
  const [status, setStatus] = useState("Hold the row and slide, or tap +6.");

  return (
    <View className="gap-8">
      <DemoSection title="Large">
        <DemoStatus>{status}</DemoStatus>
        <View className="pt-8">
          <AvatarGroup
            members={MEMBERS}
            size="lg"
            labels={{ label: "Project members" }}
            onScrub={tick}
            onMemberPress={(member) => setStatus(`Opened ${member.name}.`)}
            topInset={TOP}
            bottomInset={BOTTOM}
          />
        </View>
      </DemoSection>
      <DemoSection title="Medium, five shown">
        <View className="pt-8">
          <AvatarGroup
            members={MEMBERS.slice(0, 7)}
            max={5}
            onScrub={tick}
            topInset={TOP}
            bottomInset={BOTTOM}
          />
        </View>
      </DemoSection>
      <DemoSection title="Small, no overflow">
        <View className="pt-8">
          <AvatarGroup members={MEMBERS.slice(4, 7)} size="sm" onScrub={tick} />
        </View>
      </DemoSection>
    </View>
  );
}
