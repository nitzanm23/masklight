/**
 * MaskLight: the tool rail: select, and drawing a rectangle or an ellipse.
 *
 * A column along the side of the photo, and a row above it on a phone.
 */

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t } from "../../i18n";
import type { Tool } from "../stage";
import { useSnapshot, useStore } from "./context";
import { Icon, type IconName } from "./icon";

/** The tools, each named by its tool in t().chrome, with its key. */
const TOOLS: { tool: Tool; icon: IconName; key: string }[] = [
  { tool: "select", icon: "select", key: "V" },
  { tool: "rectangle", icon: "rectangle", key: "R" },
  { tool: "ellipse", icon: "ellipse", key: "E" },
];

/** The tool rail. Until a photo is open it waits on a phone, and it is turned off elsewhere. */
export function ToolRail() {
  const store = useStore();
  const { doc, tool: current } = useSnapshot();
  return (
    <nav
      aria-label={t().chrome.tools}
      className={cn(
        "glass absolute start-(--gap) top-[calc(var(--gap)*2+var(--bar))] z-3 flex gap-1 rounded-2xl p-1 wide:flex-col wide:rounded-[18px] wide:p-1.5",
        !doc && "max-wide:hidden",
      )}
    >
      {TOOLS.map(({ tool, icon, key }) => {
        const label = t().chrome[tool];
        return (
          <Button
            key={tool}
            variant="tool"
            aria-label={label}
            title={`${label} (${key})`}
            aria-keyshortcuts={key}
            aria-pressed={tool === current}
            disabled={!doc}
            onClick={() => store.run(`tool:${tool}`)}
          >
            <Icon name={icon} />
          </Button>
        );
      })}
    </nav>
  );
}
