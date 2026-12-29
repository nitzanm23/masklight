/**
 * MaskLight: the contents of the Keyboard shortcuts and About dialogs.
 */

import { t } from "../../i18n";
import { Credit } from "./Credit";

/** The shortcuts as they show on this computer: ⌘ on a Mac, Ctrl elsewhere. */
export function shortcutRows(mac: boolean): [string, string][] {
  const command = mac ? "⌘" : "Ctrl";
  const { arrows, keys } = t().shortcuts;
  return [
    ["V, R, E", keys.tools],
    ["F", keys.faces],
    ["C", keys.compare],
    [arrows, keys.move],
    ["Delete", keys.remove],
    ["Escape", keys.clear],
    ["+, -", keys.zoom],
    ["0, 1", keys.fit],
    [`${command} Z`, keys.undo],
    [mac ? "⌘ Shift Z" : "Ctrl Y", keys.redo],
    [`${command} O, S, E`, keys.files],
  ];
}

const LIST = "grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2";

/** The shortcuts as a list of keys and what they do. */
export function ShortcutList({ mac }: { mac: boolean }) {
  return (
    <dl className={LIST}>
      {shortcutRows(mac).map(([keys, action]) => (
        <div key={keys} className="contents">
          <dt>
            <kbd>{keys}</kbd>
          </dt>
          <dd className="text-muted">{action}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The versions Python reported, the source code link, and the credit lines. */
export function About({ versions }: { versions: Record<string, string> }) {
  const rows: [string, string][] = [
    ["MaskLight", versions.masklight ?? ""],
    ["Python", versions.python ?? ""],
    ["NumPy", versions.numpy ?? ""],
    ["Pillow", versions.pillow ?? ""],
    ["OpenCV", versions.opencv ?? t().about.opencvLater],
  ];
  return (
    <div className="grid gap-4">
      <dl className={LIST}>
        {rows.map(([name, version]) => (
          <div key={name} className="contents">
            <dt className="text-muted">{name}</dt>
            <dd className="tabular-nums">{version}</dd>
          </div>
        ))}
      </dl>
      <p>
        <a
          href="https://github.com/nitzanm23/masklight"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t().about.source}
        </a>
      </p>
      <Credit className="border-t border-line pt-3.5" />
    </div>
  );
}
