/**
 * MaskLight: modal dialogs, for questions, choices, menus and the help panels.
 *
 * A dialog is built from a short description and settles with the button that closed it, so
 * the editor can write `if ((await showDialog(...)) === "discard")`. It uses the browser's own
 * <dialog>, which keeps focus inside it and closes with Escape.
 */

import { h } from "../dom";

export interface DialogChoice {
  value: string;
  label: string;
  note?: string;
  disabled?: boolean;
}

export interface DialogAction {
  value: string;
  label: string;
  tone?: "primary" | "danger";
  /** The label's language, when it differs from the editor's (the language switch). */
  lang?: string;
}

export interface DialogOptions {
  title: string;
  text?: string;
  body?: HTMLElement;
  /** Radio choices above the buttons, such as the export formats. */
  choices?: DialogChoice[];
  chosen?: string;
  actions: DialogAction[];
  /** A list of commands instead of a question. */
  menu?: boolean;
}

let count = 0;

/**
 * The button that has focus when a dialog opens: its main action, or the first that does not
 * destroy anything, so Enter never discards edits by accident.
 */
function focusOn(actions: DialogAction[]): DialogAction | undefined {
  return (
    actions.find((action) => action.tone === "primary") ??
    actions.find((action) => action.tone !== "danger")
  );
}

/**
 * Shows a modal dialog in host and settles with the value of the button that closed it. With
 * choices the value is "action:choice", such as "export:webp". Escape settles with null.
 */
export function showDialog(
  host: HTMLElement,
  options: DialogOptions,
): Promise<string | null> {
  return new Promise((resolve) => {
    const name = `choice-${++count}`;
    const choices = options.choices
      ? h(
          "fieldset",
          { class: "choices" },
          h("legend", { class: "visually-hidden" }, options.title),
          ...options.choices.map((choice) =>
            h(
              "label",
              { class: `choice${choice.disabled ? " disabled" : ""}` },
              h("input", {
                type: "radio",
                name,
                value: choice.value,
                checked: choice.value === options.chosen,
                disabled: choice.disabled,
              }),
              h("span", { class: "choice-label" }, choice.label),
              choice.note
                ? h("span", { class: "choice-note" }, choice.note)
                : null,
            ),
          ),
        )
      : null;
    const form = h(
      "form",
      { method: "dialog" },
      h("h2", {}, options.title),
      options.text ? h("p", {}, options.text) : null,
      options.body,
      choices,
      h(
        "div",
        { class: options.menu ? "menu-actions" : "dialog-actions" },
        ...options.actions.map((action) =>
          h(
            "button",
            {
              value: action.value,
              class: action.tone ?? "",
              lang: action.lang,
              autofocus: action === focusOn(options.actions),
            },
            action.label,
          ),
        ),
      ),
    );
    const dialog = h(
      "dialog",
      {
        class: `glass${options.menu ? " menu" : ""}`,
        "aria-label": options.title,
      },
      form,
    );
    dialog.addEventListener("close", () => {
      const value = dialog.returnValue;
      const picked = form.querySelector<HTMLInputElement>(
        `input[name="${name}"]:checked`,
      );
      dialog.remove();
      resolve(value ? (picked ? `${value}:${picked.value}` : value) : null);
    });
    host.append(dialog);
    dialog.showModal();
  });
}

/** Splits a dialog's answer, "export:webp", into its action and its choice. */
export function readAnswer(answer: string | null): {
  action: string;
  choice: string;
} {
  const [action = "", choice = ""] = (answer ?? "").split(":");
  return { action, choice };
}
