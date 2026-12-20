import type { ComponentType } from "react";
import { AccordionShowcase } from "./accordion-showcase";
import { AddToCartShowcase } from "./add-to-cart-showcase";
import { AgentActivityShowcase } from "./agent-activity-showcase";
import { AlertShowcase } from "./alert-showcase";
import { ApprovalCardShowcase } from "./approval-card-showcase";
import { AvatarGroupShowcase } from "./avatar-group-showcase";
import { BadgeShowcase } from "./badge-showcase";
import { BeforeAfterShowcase } from "./before-after-showcase";
import { BookmarkButtonShowcase } from "./bookmark-button-showcase";
import { BottomSheetShowcase } from "./bottom-sheet-showcase";
import { ButtonShowcase } from "./button-showcase";
import { CardShowcase } from "./card-showcase";
import { CheckboxShowcase } from "./checkbox-showcase";
import { CitationsShowcase } from "./citations-showcase";
import { CodeBlockShowcase } from "./code-block-showcase";
import { ColorPickerShowcase } from "./color-picker-showcase";
import { ConfettiShowcase } from "./confetti-showcase";
import { CopyButtonShowcase } from "./copy-button-showcase";
import { DonutShowcase } from "./donut-showcase";
import { ExpandableShowcase } from "./expandable-showcase";
import { FileDiffShowcase } from "./file-diff-showcase";
import { FollowButtonShowcase } from "./follow-button-showcase";
import { ImageGenerationShowcase } from "./image-generation-showcase";
import { ImageViewerShowcase } from "./image-viewer-showcase";
import { InputShowcase } from "./input-showcase";
import { KeypadShowcase } from "./keypad-showcase";
import { LikeButtonShowcase } from "./like-button-showcase";
import { LineChartShowcase } from "./line-chart-showcase";
import { LoaderShowcase } from "./loader-showcase";
import { LoadingStatesShowcase } from "./loading-states-showcase";
import { LockToggleShowcase } from "./lock-toggle-showcase";
import { MenuShowcase } from "./menu-showcase";
import { MessageBubbleShowcase } from "./message-bubble-showcase";
import { MessageScrollerShowcase } from "./message-scroller-showcase";
import { MessageShowcase } from "./message-showcase";
import { MorphingModalShowcase } from "./morphing-modal-showcase";
import { MultiSelectShowcase } from "./multi-select-showcase";
import { MuteToggleShowcase } from "./mute-toggle-showcase";
import { NotificationBellShowcase } from "./notification-bell-showcase";
import { NumberShowcase } from "./number-showcase";
import { OTPShowcase } from "./otp-showcase";
import { PromptInputShowcase } from "./prompt-input-showcase";
import { RadioShowcase } from "./radio-showcase";
import { RangeSliderShowcase } from "./range-slider-showcase";
import { SelectShowcase } from "./select-showcase";
import { SlideButtonShowcase } from "./slide-button-showcase";
import { SortableListShowcase } from "./sortable-list-showcase";
import { SparklineShowcase } from "./sparkline-showcase";
import { StarRatingShowcase } from "./star-rating-showcase";
import { StreamingResponseShowcase } from "./streaming-response-showcase";
import { SwipeDeckShowcase } from "./swipe-deck-showcase";
import { SwipeShowcase } from "./swipe-showcase";
import { SwitchShowcase } from "./switch-showcase";
import { TabsShowcase } from "./tabs-showcase";
import { TextAnimationShowcase } from "./text-animation-showcase";
import { ToastShowcase } from "./toast-showcase";
import { TodoListShowcase } from "./todo-list-showcase";
import { ToolApprovalShowcase } from "./tool-approval-showcase";
import { ToolResultShowcase } from "./tool-result-showcase";
import { UpvoteButtonShowcase } from "./upvote-button-showcase";
import { VoiceOrbShowcase } from "./voice-orb-showcase";
import { WheelPickerShowcase } from "./wheel-picker-showcase";

export type ComponentEntry = {
  /** Route segment, matching the beui.dev slug where one exists. */
  slug: string;
  title: string;
  description: string;
  Showcase: ComponentType;
  /** Shows previous, next and done controls above the keyboard. */
  keyboard?: boolean;
  /** Distinct animations the entry ships, when more than one. Colors don't count. */
  variants?: number;
  /** ISO date the entry reached beui.dev, which marks it New there for a week. */
  launchedAt?: string;
};

export type ComponentGroup = { title: string; items: ComponentEntry[] };

export const groups: ComponentGroup[] = [
  {
    title: "Actions",
    items: [
      {
        slug: "button",
        title: "Button",
        description: "Spring press, ripple, icons and a stateful variant.",
        Showcase: ButtonShowcase,
        variants: 2,
      },
      {
        slug: "expandable-control",
        title: "Expandable Control",
        description: "Buttons and chips that spring open to reveal more.",
        Showcase: ExpandableShowcase,
      },
      {
        slug: "menu",
        launchedAt: "2026-10-18",
        title: "Menu",
        description:
          "A pull-down menu with submenus you can slide a finger through.",
        Showcase: MenuShowcase,
      },
      {
        slug: "card",
        title: "Card",
        description: "Composable surfaces, selectable with press feedback.",
        Showcase: CardShowcase,
      },
    ],
  },
  {
    title: "Forms",
    items: [
      {
        slug: "input",
        title: "Input",
        description: "Error shake, focus ring and a drawn success check.",
        Showcase: InputShowcase,
        keyboard: true,
      },
      {
        slug: "otp-input",
        title: "OTP Input",
        description: "Digits roll into slots, with SMS autofill.",
        Showcase: OTPShowcase,
        keyboard: true,
      },
      {
        slug: "keypad",
        launchedAt: "2026-11-13",
        title: "Keypad",
        description: "A number pad to use as is or build key by key.",
        Showcase: KeypadShowcase,
        variants: 2,
      },
      {
        slug: "slide-button",
        launchedAt: "2026-11-13",
        title: "Slide Button",
        description:
          "Drag a thumb across to confirm, then watch it spin and check.",
        Showcase: SlideButtonShowcase,
      },
      {
        slug: "select",
        title: "Select",
        description: "A panel that unfolds out of its trigger.",
        Showcase: SelectShowcase,
      },
      {
        slug: "multi-select",
        title: "Multi Select",
        description: "Searchable options that become removable chips.",
        Showcase: MultiSelectShowcase,
      },
      {
        slug: "color-picker",
        title: "Color Picker",
        description: "A popover picker with a loupe under your finger.",
        Showcase: ColorPickerShowcase,
      },
      {
        slug: "checkbox",
        title: "Checkbox",
        description: "A checkmark that draws itself in.",
        Showcase: CheckboxShowcase,
      },
      {
        slug: "radio",
        title: "Radio Group",
        description: "One dot glides to the option you pick.",
        Showcase: RadioShowcase,
      },
      {
        slug: "range-slider",
        title: "Range Slider",
        description: "A bar thumb that glides between steps.",
        Showcase: RangeSliderShowcase,
      },
      {
        slug: "wheel-picker",
        launchedAt: "2026-12-07",
        title: "Wheel Picker",
        description:
          "Rows on a drum that coast and settle, with a date picker.",
        Showcase: WheelPickerShowcase,
      },
      {
        slug: "switch",
        title: "Switch",
        description: "A weighty thumb that squishes and stretches.",
        Showcase: SwitchShowcase,
      },
    ],
  },
  {
    title: "Micro-interactions",
    items: [
      {
        slug: "like-button",
        launchedAt: "2026-12-07",
        title: "Like Button",
        description: "A heart that blooms, throws sparks and rolls its count.",
        Showcase: LikeButtonShowcase,
      },
      {
        slug: "bookmark-button",
        launchedAt: "2026-12-07",
        title: "Bookmark Button",
        description: "A ribbon that drops into the bookmark with a check.",
        Showcase: BookmarkButtonShowcase,
      },
      {
        slug: "star-rating",
        launchedAt: "2026-12-07",
        title: "Star Rating",
        description:
          "Tap or drag; the stars fill in a wave and the last one pops.",
        Showcase: StarRatingShowcase,
      },
      {
        slug: "copy-button",
        launchedAt: "2026-12-07",
        title: "Copy Button",
        description: "The copy icon gives way to a check that draws itself.",
        Showcase: CopyButtonShowcase,
      },
      {
        slug: "follow-button",
        launchedAt: "2026-12-07",
        title: "Follow Button",
        description:
          "Closes into a spinner, checks, then opens into Following.",
        Showcase: FollowButtonShowcase,
      },
      {
        slug: "confetti",
        launchedAt: "2026-12-07",
        title: "Confetti",
        description: "Paper that pops, tumbles and drifts down, from one call.",
        Showcase: ConfettiShowcase,
      },
      {
        slug: "upvote-button",
        launchedAt: "2026-12-07",
        title: "Upvote Button",
        description:
          "Fills from the bottom as the arrow shoots out and a +1 floats.",
        Showcase: UpvoteButtonShowcase,
      },
      {
        slug: "notification-bell",
        launchedAt: "2026-12-07",
        title: "Notification Bell",
        description:
          "Swings with ring waves; the badge pops, bumps and tucks away.",
        Showcase: NotificationBellShowcase,
      },
      {
        slug: "lock-toggle",
        launchedAt: "2026-12-07",
        title: "Lock Toggle",
        description: "The shackle drops home with a knock and the key turns.",
        Showcase: LockToggleShowcase,
      },
      {
        slug: "mute-toggle",
        launchedAt: "2026-12-07",
        title: "Mute Toggle",
        description: "Waves fold into the speaker and a slash cuts through.",
        Showcase: MuteToggleShowcase,
      },
      {
        slug: "add-to-cart",
        launchedAt: "2026-12-07",
        title: "Add to Cart",
        description: "A button that opens into a stepper with a rolling count.",
        Showcase: AddToCartShowcase,
      },
    ],
  },
  {
    title: "Navigation and lists",
    items: [
      {
        slug: "bouncy-accordion",
        title: "Bouncy Accordion",
        description: "FAQ rows that spring apart as they open.",
        Showcase: AccordionShowcase,
      },
      {
        slug: "tabs",
        title: "Tabs",
        description: "Pill, segment and underline with a gliding indicator.",
        Showcase: TabsShowcase,
        variants: 4,
      },
      {
        slug: "swipeable-list",
        title: "Swipeable List",
        description: "Rows that swipe to reveal actions.",
        Showcase: SwipeShowcase,
      },
      {
        slug: "swipe-deck",
        launchedAt: "2026-12-20",
        title: "Swipe Deck",
        description: "A card stack you fling left or right, with undo.",
        Showcase: SwipeDeckShowcase,
      },
      {
        slug: "sortable-stack",
        launchedAt: "2026-12-20",
        title: "Sortable List",
        description: "Long press a row and drag it to a new place.",
        Showcase: SortableListShowcase,
      },
    ],
  },
  {
    title: "Charts",
    items: [
      {
        slug: "line-chart",
        launchedAt: "2026-12-20",
        title: "Line Chart",
        description: "Draws itself in; drag to scrub point by point.",
        Showcase: LineChartShowcase,
      },
      {
        slug: "sparkline",
        launchedAt: "2026-12-20",
        title: "Sparkline",
        description: "A small trend that draws in and morphs to new values.",
        Showcase: SparklineShowcase,
      },
      {
        slug: "donut",
        launchedAt: "2026-12-20",
        title: "Donut",
        description: "A ring that sweeps in; tap a segment to lift it out.",
        Showcase: DonutShowcase,
      },
    ],
  },
  {
    title: "Motion",
    items: [
      {
        slug: "avatar-group",
        launchedAt: "2026-12-20",
        title: "Avatar Group",
        description:
          "Overlapping avatars you hold to name, with everyone in a sheet.",
        Showcase: AvatarGroupShowcase,
        variants: 3,
      },
      {
        slug: "image-viewer",
        launchedAt: "2026-12-20",
        title: "Image Viewer",
        description: "Photos that grow full screen, zoom and swipe away.",
        Showcase: ImageViewerShowcase,
      },
      {
        slug: "before-after",
        launchedAt: "2026-12-20",
        title: "Before After",
        description: "Drag a divider to compare two images.",
        Showcase: BeforeAfterShowcase,
        variants: 2,
      },
      {
        slug: "number",
        title: "Number Animation",
        description: "Rolling tickers and count-ups.",
        Showcase: NumberShowcase,
        variants: 2,
      },
      {
        slug: "text-animation",
        title: "Text Animation",
        description: "Reveals, sweeps, shimmers, cascades and scrambles.",
        Showcase: TextAnimationShowcase,
        variants: 5,
      },
      {
        slug: "alert",
        title: "Alert",
        description: "Feedback that eases in and folds away.",
        Showcase: AlertShowcase,
      },
      {
        slug: "animated-badge",
        title: "Animated Badge",
        description: "Status pills whose icon and label roll.",
        Showcase: BadgeShowcase,
      },
      {
        slug: "loader",
        title: "Loader",
        description: "Seventeen indicators from one size prop.",
        Showcase: LoaderShowcase,
        variants: 17,
      },
      {
        slug: "morphing-modal",
        launchedAt: "2026-10-28",
        title: "Morphing Modal",
        description:
          "A card that springs to the size of each view you open in it.",
        Showcase: MorphingModalShowcase,
      },
      {
        slug: "bottom-sheet",
        launchedAt: "2026-12-07",
        title: "Bottom Sheet",
        description:
          "Rests at snap points or fits its content, and hands off to its list.",
        Showcase: BottomSheetShowcase,
      },
      {
        slug: "toast",
        launchedAt: "2026-11-02",
        title: "Toast",
        description: "Pill toasts that stack, spread out and swipe away.",
        Showcase: ToastShowcase,
      },
    ],
  },
  {
    title: "AI agents",
    items: [
      {
        slug: "message",
        launchedAt: "2026-10-18",
        title: "Message",
        description:
          "Rows that rise out of their corner, with avatars and typing dots.",
        Showcase: MessageShowcase,
      },
      {
        slug: "message-bubble",
        launchedAt: "2026-10-18",
        title: "Message Bubble",
        description:
          "Six surfaces that pop from their corner, and a show more.",
        Showcase: MessageBubbleShowcase,
        variants: 2,
      },
      {
        slug: "message-scroller",
        launchedAt: "2026-10-18",
        title: "Message Scroller",
        description: "Follows new output and lets go when you scroll up.",
        Showcase: MessageScrollerShowcase,
        keyboard: true,
      },
      {
        slug: "prompt-input",
        launchedAt: "2026-10-18",
        title: "Prompt Input",
        description: "A chat composer with attachments, voice and stop.",
        Showcase: PromptInputShowcase,
        keyboard: true,
      },
      {
        slug: "streaming-response",
        launchedAt: "2026-10-18",
        title: "Streaming Response",
        description: "A reply that streams in, then settles with actions.",
        Showcase: StreamingResponseShowcase,
      },
      {
        slug: "loading-states",
        launchedAt: "2026-10-18",
        title: "Agent Loading States",
        description: "Shimmers, cycling reasoning text and a progress timer.",
        Showcase: LoadingStatesShowcase,
        variants: 3,
      },
      {
        slug: "agent-activity",
        launchedAt: "2026-10-18",
        title: "Agent Activity",
        description: "Steps, searches and tool calls in one live log.",
        Showcase: AgentActivityShowcase,
        variants: 5,
      },
      {
        slug: "todo-list",
        launchedAt: "2026-10-18",
        title: "Todo List",
        description: "A plan whose marks morph as tasks finish.",
        Showcase: TodoListShowcase,
      },
      {
        slug: "tool-approval",
        launchedAt: "2026-10-18",
        title: "Tool Approval",
        description: "Hold to let an agent run a tool.",
        Showcase: ToolApprovalShowcase,
      },
      {
        slug: "approval-card",
        launchedAt: "2026-10-18",
        title: "Approval Card",
        description: "Swipeable questions, or a review to approve.",
        Showcase: ApprovalCardShowcase,
        keyboard: true,
        variants: 2,
      },
      {
        slug: "tool-result",
        launchedAt: "2026-10-18",
        title: "Tool Result",
        description: "Output that streams in, then folds into a result.",
        Showcase: ToolResultShowcase,
        variants: 2,
      },
      {
        slug: "citations",
        launchedAt: "2026-10-18",
        title: "Citations",
        description: "Tap a number and its source springs up.",
        Showcase: CitationsShowcase,
      },
      {
        slug: "code-block",
        launchedAt: "2026-10-18",
        title: "Code Block",
        description: "Streaming code with fixed line numbers and wrap.",
        Showcase: CodeBlockShowcase,
      },
      {
        slug: "file-diff",
        launchedAt: "2026-10-18",
        title: "File Diff",
        description: "Changes with live counts and folded context.",
        Showcase: FileDiffShowcase,
      },
      {
        slug: "image-generation",
        launchedAt: "2026-10-18",
        title: "Image Generation",
        description: "A dot field you can steer while the image forms.",
        Showcase: ImageGenerationShowcase,
      },
      {
        slug: "voice-orb",
        launchedAt: "2026-10-18",
        title: "Voice Orb",
        description: "A liquid sphere that moves with your voice.",
        Showcase: VoiceOrbShowcase,
      },
    ],
  },
];

export const entries = groups.flatMap((group) => group.items);

/** Every animated component and variant, for the home screen's count. */
export const variantCount = entries.reduce(
  (total, entry) => total + (entry.variants ?? 1),
  0,
);

export function findEntry(slug: string | undefined) {
  return entries.find((entry) => entry.slug === slug);
}
