/**
 * MaskLight: the top bar: the logo, the photo's name, and the file commands.
 *
 * Every button runs a command by the same name its keyboard shortcut runs (keys.ts), so a
 * button and its key always do the same thing. More holds the rest in a menu: Redo on a phone,
 * where the bar has no room for it, Save as and Batch in the desktop app, help, and the other
 * language.
 */

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { t } from "../../i18n";
import { type MenuCommand, other } from "../store";
import { useContext } from "react";
import { PortalContext, useMedia, useSnapshot, useStore } from "./context";
import { Icon } from "./icon";

/** Where the top bar has no room for Redo, so More offers it. */
export const NARROW = "(max-width: 899px)";

/** A thin line between groups of buttons. */
function Divider() {
  return (
    <span
      aria-hidden="true"
      className="mx-1.5 h-[22px] w-px bg-line-strong max-wide:hidden"
    />
  );
}

/** The logo, a link back to the product page on the website, and a plain image in the app. */
function Brand() {
  const store = useStore();
  const { lang } = useSnapshot();
  const { base, sites, engine } = store.options;
  const logo = (
    <picture>
      <source media="(max-width: 520px)" srcSet={`${base}brand/mark.svg`} />
      <img
        src={`${base}brand/logo-dark.svg`}
        alt=""
        width={158}
        height={40}
        className="h-[30px] w-auto wide:h-8"
      />
    </picture>
  );
  // The desktop app has no website behind it, so its logo is not a link.
  return engine.kind === "browser" ? (
    <a
      className="flex-none rounded-[10px]"
      href={sites[lang]}
      aria-label={t().chrome.homeLabel}
    >
      {logo}
    </a>
  ) : (
    <span
      className="flex-none rounded-[10px]"
      role="img"
      aria-label="MaskLight"
    >
      {logo}
    </span>
  );
}

/** The photo's name and size, with a small light while there are unsaved edits. */
function Title() {
  const { doc, photoName, unsaved } = useSnapshot();
  return (
    <p className="me-auto flex min-w-0 items-baseline gap-2.5 text-muted">
      {doc ? (
        <>
          <span
            className={cn(
              "truncate font-[550] text-text",
              unsaved &&
                "after:ms-2 after:inline-block after:size-[7px] after:rounded-full after:bg-light after:align-[2px] after:content-['']",
            )}
          >
            {photoName}
          </span>
          <span className="flex-none text-small tabular-nums max-[420px]:hidden">
            {doc.width} × {doc.height}
          </span>
        </>
      ) : (
        t().chrome.noPhoto
      )}
    </p>
  );
}

/** A file command with its word beside the icon. Phones hide the word, not the name. */
function Labelled({
  command,
  label,
  icon,
  keys,
  amber = false,
  disabled,
}: {
  command: "open" | "save" | "export";
  label: string;
  icon: "open" | "save" | "export";
  keys: string;
  amber?: boolean;
  disabled: boolean;
}) {
  const store = useStore();
  return (
    <Button
      variant={amber ? "barAmber" : "bar"}
      className={cn(
        "wide:ps-[11px] wide:pe-[13px]",
        amber && "ms-0.5 wide:ms-1 max-[329px]:ms-0.5",
      )}
      aria-label={label}
      aria-keyshortcuts={keys}
      disabled={disabled}
      onClick={() => store.run(command)}
    >
      <Icon name={icon} />
      <span className="max-wide:hidden">{label}</span>
    </Button>
  );
}

/** The More menu. */
function More({ ready }: { ready: boolean }) {
  const store = useStore();
  const { doc, canRedo, lang } = useSnapshot();
  const narrow = useMedia(NARROW);
  const container = useContext(PortalContext);
  const desktop = store.options.engine.kind === "desktop";
  const editing = doc !== null;
  const words = t().editor;
  const items: { command: MenuCommand; label: string; lang?: string }[] = [
    ...(narrow && editing && canRedo
      ? [{ command: "redo" as const, label: t().chrome.redo }]
      : []),
    ...(desktop && editing
      ? [
          { command: "save-as" as const, label: words.saveAs },
          { command: "batch" as const, label: words.batch },
        ]
      : []),
    ...(desktop
      ? []
      : [{ command: "desktop" as const, label: words.getDesktop }]),
    { command: "shortcuts", label: words.shortcuts },
    { command: "about", label: words.about },
    { command: "language", label: t().otherLanguage, lang: other(lang) },
  ];
  return (
    // Not modal: the rest of the editor stays as it is while the menu is open, and a click
    // anywhere else closes it.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild disabled={!ready}>
        <Button
          variant="bar"
          aria-label={t().chrome.more}
          title={t().chrome.more}
        >
          <Icon name="more" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" container={container}>
        <DropdownMenuLabel>{words.more}</DropdownMenuLabel>
        {items.map((item) => (
          <DropdownMenuItem
            key={item.command}
            lang={item.lang}
            onSelect={() => store.menu(item.command)}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The top bar along the top of the window. */
export function TopBar() {
  const store = useStore();
  const { state, doc, canUndo, canRedo, lang } = useSnapshot();
  const { mac, sites, engine } = store.options;
  const keys = (onMac: string, elsewhere: string) => (mac ? onMac : elsewhere);
  const ready = state !== "starting" && state !== "failed";
  const editing = doc !== null;
  const chrome = t().chrome;
  return (
    <header className="glass absolute inset-x-(--gap) top-(--gap) z-3 flex h-(--bar) items-center gap-2 ps-2.5 pe-1 wide:gap-4 wide:ps-3.5 wide:pe-2">
      <Brand />
      <h1 className="sr-only">{chrome.editor}</h1>
      <Title />
      <div className="flex items-center gap-1 max-[329px]:gap-px">
        {engine.kind === "browser" ? (
          <>
            <Button
              asChild
              variant="bar"
              className="wide:ps-[11px] wide:pe-[13px]"
            >
              <a href={sites[lang]} aria-label={chrome.home}>
                <Icon name="home" />
                <span className="max-wide:hidden">{chrome.home}</span>
              </a>
            </Button>
            <Divider />
          </>
        ) : null}
        {/* Undo turns back against the reading direction, so its arrows mirror right to left. */}
        <Button
          variant="bar"
          aria-label={chrome.undo}
          title={chrome.undo}
          aria-keyshortcuts={keys("Meta+Z", "Control+Z")}
          disabled={!canUndo}
          onClick={() => store.run("undo")}
        >
          <Icon name="undo" className="rtl:-scale-x-100" />
        </Button>
        <Button
          variant="bar"
          className="max-wide:hidden"
          aria-label={chrome.redo}
          title={chrome.redo}
          aria-keyshortcuts={keys("Meta+Shift+Z", "Control+Y")}
          disabled={!canRedo}
          onClick={() => store.run("redo")}
        >
          <Icon name="redo" className="rtl:-scale-x-100" />
        </Button>
        <Divider />
        <Labelled
          command="open"
          label={chrome.open}
          icon="open"
          keys={keys("Meta+O", "Control+O")}
          disabled={!ready}
        />
        <Labelled
          command="save"
          label={chrome.save}
          icon="save"
          keys={keys("Meta+S", "Control+S")}
          disabled={!editing}
        />
        <Labelled
          command="export"
          label={chrome.export}
          icon="export"
          keys={keys("Meta+E", "Control+E")}
          amber
          disabled={!editing}
        />
        <More ready={ready} />
      </div>
    </header>
  );
}
