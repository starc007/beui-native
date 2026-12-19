import * as Haptics from "expo-haptics";
import { type ComponentType, useState } from "react";
import { Platform, Text, View } from "react-native";
import { useResolveClassNames } from "uniwind";
import { type ButtonIconProps, SortableList } from "../../src";
import { DemoSection, DemoStatus } from "./demo";
import { CalendarIcon, EditIcon, FileIcon, PackageIcon } from "./icons";

type Task = {
  id: string;
  title: string;
  detail: string;
  icon: ComponentType<ButtonIconProps>;
};

const TASKS: Task[] = [
  {
    id: "research",
    title: "Collect references",
    detail: "Find the right direction",
    icon: FileIcon,
  },
  {
    id: "design",
    title: "Explore the visual system",
    detail: "Type, color and layout",
    icon: EditIcon,
  },
  {
    id: "plan",
    title: "Plan the release",
    detail: "Dates and owners",
    icon: CalendarIcon,
  },
  {
    id: "ship",
    title: "Ship something useful",
    detail: "Polish the details and release",
    icon: PackageIcon,
  },
];

// Haptics are native only; the web preview simply skips them.
const haptics = Platform.OS !== "web";

function TaskRow({ task }: { task: Task }) {
  const { color } = useResolveClassNames("text-muted");
  const Icon = task.icon;
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-9 w-9 items-center justify-center rounded-full bg-foreground/5">
        <Icon size={16} color={color} />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-medium text-foreground">
          {task.title}
        </Text>
        <Text className="text-xs text-muted">{task.detail}</Text>
      </View>
    </View>
  );
}

export function SortableListShowcase() {
  const [tasks, setTasks] = useState(TASKS);
  const [status, setStatus] = useState(
    "Long press a row, or drag its grip, to reorder.",
  );

  return (
    <DemoSection>
      <DemoStatus>{status}</DemoStatus>
      <SortableList
        items={tasks}
        onItemsChange={setTasks}
        accessibilityLabel="Studio priorities"
        getItemLabel={(task) => task.title}
        renderItem={(task) => <TaskRow task={task} />}
        onDragStart={() => {
          if (haptics) {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }
        }}
        onPositionChange={() => {
          if (haptics) void Haptics.selectionAsync();
        }}
        onDragEnd={(task, from, to) => {
          if (from !== to) {
            setStatus(`${task.title} moved to ${to + 1} of ${TASKS.length}`);
          }
        }}
      />
    </DemoSection>
  );
}
