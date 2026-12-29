/**
 * MaskLight: the editor's state and commands, which the React components read and call.
 *
 * Every edit goes through edit(): it records the new document in the history, publishes a new
 * snapshot, and asks the engine for a new preview. The engine renders one preview at a time. If
 * the document changed while one was being drawn, it draws once more with the latest document
 * when it finishes, so a fast slider never queues up a backlog of previews.
 *
 * Buttons and keys both arrive as command names (run()), so each command lives in one place.
 * The components subscribe through useSyncExternalStore and get one immutable snapshot per
 * change, which is all they render from.
 *
 * The stage (stage.ts) stays imperative: it draws the photo and the regions with pointer math
 * that React has no part in. The store owns it, tells it what to show, and hears back what the
 * person did with it. StageView only puts its element on the page.
 */

import { type Lang, fromEngine, t } from "../i18n";
import type { Engine, ExportFormat, Opened } from "./engine/types";
import { isProject } from "./files";
import type { Box } from "./geometry";
import { History } from "./history";
import { type Command, commandFor } from "./keys";
import {
  type Area,
  type Effect,
  type MaskDocument,
  type Shape,
  addLayer,
  addRegions,
  emptyDocument,
  featherFromPercent,
  moveLayer,
  nextId,
  nextRegionNumber,
  removeLayer,
  removeRegion,
  toggleLayerRegion,
  updateLayer,
  updateRegion,
} from "./model";
import {
  type KeyValueStore,
  type Settings,
  formatChoices,
  loadSettings,
  saveSettings,
} from "./settings";
import { Stage, type Tool } from "./stage";

/** A sample photo the welcome card offers. */
export interface Sample {
  id: string;
  label: string;
  width: number;
  height: number;
}

export interface EditorOptions {
  engine: Engine;
  /** The site's base path, where samples/ and brand/ are. */
  base: string;
  samples: Sample[];
  /** The product page in each language, which the web app links back to. */
  sites: Record<Lang, string>;
  /** localStorage, or the desktop app's settings file. Null where storage is blocked. */
  storage: KeyValueStore | null;
  fetchBytes(url: string): Promise<Uint8Array>;
  reduceMotion: boolean;
  /** Whether shortcuts use the Command key. */
  mac: boolean;
  /** The language the editor starts in. More offers the other one. */
  lang: Lang;
  /**
   * Puts the page and the app in a language: its direction, the messages, the stored pick, and
   * on the desktop the file dialogs.
   */
  setLanguage(lang: Lang): void;
}

export type AppState = "starting" | "empty" | "editing" | "failed";
export type PanelTab = "regions" | "layers" | "effects";
export type Tone = "info" | "error";
export type MenuCommand =
  "redo" | "save-as" | "batch" | "desktop" | "shortcuts" | "about" | "language";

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
}

/** A question for the person, which DialogHost shows and settle() answers. */
export interface DialogRequest {
  title: string;
  text?: string;
  /** A panel of facts under the text: the shortcuts or the versions. */
  body?: "shortcuts" | "about";
  /** Radio choices above the buttons, such as the export formats. */
  choices?: DialogChoice[];
  chosen?: string;
  actions: DialogAction[];
}

/** One short message at the bottom of the window. */
export interface Message {
  text: string;
  tone: Tone;
  /** Counts up with every message, so the same words shown twice still count as new. */
  id: number;
}

/** Everything the components render, replaced as a whole on every change. */
export interface Snapshot {
  lang: Lang;
  state: AppState;
  doc: MaskDocument | null;
  photoName: string;
  region: string | null;
  layer: string | null;
  /** Image URLs of each effect on a corner of the photo. */
  thumbnails: Partial<Record<Effect, string>>;
  findingFaces: boolean;
  /** A preview is taking a moment. */
  working: boolean;
  unsaved: boolean;
  canUndo: boolean;
  canRedo: boolean;
  tool: Tool;
  comparing: boolean;
  zoom: { scale: number; fitted: boolean };
  tab: PanelTab;
  /** Why Python did not start, if it did not, kept in English to show in either language. */
  failure: string | null;
  /** The engine's last loading message, kept in English for the same reason. */
  loading: string | null;
  versions: Record<string, string>;
  /** The open question, numbered so that each one starts fresh. */
  dialog: (DialogRequest & { id: number }) | null;
  message: Message | null;
  /** A file is being dragged over the window. */
  dropping: boolean;
}

/** The part of the snapshot the store keeps itself. The rest comes from the history and stage. */
type State = Omit<
  Snapshot,
  "doc" | "unsaved" | "canUndo" | "canRedo" | "tool" | "comparing"
>;

// A drawn region starts with a soft edge of this share of its half width.
const DRAWN_FEATHER = 15;
// How long a preview may take before the stage shows that it is working, in milliseconds.
const SLOW = 180;

/** The editor's state and commands, joined to the engine, the stage, and the history. */
export class EditorStore {
  readonly stage: Stage;
  readonly options: EditorOptions;
  private engine: Engine;
  private history = new History<MaskDocument | null>(null);
  /** The document as it was last opened or saved, to know when there are unsaved edits. */
  private savedDoc: MaskDocument | null = null;
  private settings: Settings;
  private previewUrl: string | null = null;
  private originalUrl: string | null = null;
  private rendering = false;
  private dirty = false;
  private messageTimer = 0;
  private messages = 0;
  private dialogs = 0;
  private answer: ((value: string | null) => void) | null = null;
  private listeners = new Set<() => void>();
  private state: State;
  private snapshot!: Snapshot;

  constructor(options: EditorOptions) {
    this.options = options;
    this.engine = options.engine;
    this.settings = loadSettings(options.storage);
    this.state = {
      lang: options.lang,
      state: "starting",
      photoName: "",
      region: null,
      layer: null,
      thumbnails: {},
      findingFaces: false,
      working: false,
      zoom: { scale: 1, fitted: true },
      tab: "layers",
      failure: null,
      loading: null,
      versions: {},
      dialog: null,
      message: null,
      dropping: false,
    };
    this.stage = new Stage({
      select: (id) => this.selectRegion(id),
      reshape: (id, box) =>
        this.edit((doc) => updateRegion(doc, id, box), `shape:${id}`),
      settle: () => this.history.seal(),
      draw: (shape, box) => this.drawRegion(shape, box),
      zoomed: (scale, fitted) => this.set({ zoom: { scale, fitted } }),
    });
    this.stage.setTool("select");
    this.publish();
  }

  // --- Subscribing ---
  /** Adds a listener for new snapshots, for useSyncExternalStore. Returns its removal. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The latest snapshot, for useSyncExternalStore. */
  getSnapshot = (): Snapshot => this.snapshot;

  /** Changes part of the state and publishes a new snapshot. */
  private set(change: Partial<State>): void {
    this.state = { ...this.state, ...change };
    this.publish();
  }

  /** Builds the next snapshot, redraws the stage's regions, and tells the components. */
  private publish(): void {
    const doc = this.history.current;
    this.snapshot = {
      ...this.state,
      doc,
      unsaved: doc !== null && doc !== this.savedDoc,
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      tool: this.stage.tool,
      comparing: this.stage.isComparing,
    };
    if (doc) this.stage.setDocument(doc, this.state.region);
    for (const listener of this.listeners) listener();
  }

  private get doc(): MaskDocument | null {
    return this.history.current;
  }

  // --- Commands ---
  /** Runs a command from a button or a key. */
  run(command: Command): void {
    if (command.startsWith("nudge:")) {
      const [, dx, dy] = command.split(":").map(Number);
      this.nudge(dx ?? 0, dy ?? 0);
    } else if (command.startsWith("tool:"))
      this.setTool(command.slice(5) as Tool);
    else if (command === "undo") this.undo();
    else if (command === "redo") this.redo();
    else if (command === "open") void this.choose();
    else if (command === "save") void this.save();
    else if (command === "save-as") void this.save(true);
    else if (command === "export") void this.exportPhoto();
    else if (command === "find-faces") void this.findFaces();
    else if (command === "compare") this.toggleCompare();
    else if (command === "zoom-in") this.stage.zoomStep(1);
    else if (command === "zoom-out") this.stage.zoomStep(-1);
    else if (command === "fit") this.stage.fit();
    else if (command === "actual-size") this.stage.setZoom(1);
    else if (command === "remove-region" && this.state.region)
      this.removeRegion(this.state.region);
    else if (command === "clear") {
      this.setTool("select");
      this.selectRegion(null);
    }
  }

  /** Runs a command from the More menu. */
  menu(command: MenuCommand): void {
    const words = t().editor;
    const desktop = this.engine.kind === "desktop";
    if (command === "redo") this.redo();
    else if (command === "language") this.switchLanguage();
    else if (command === "save-as") void this.save(true);
    else if (command === "batch") void this.batch();
    else if (command === "desktop")
      window.location.href = `${this.options.sites[this.state.lang]}#download`;
    else if (command === "shortcuts")
      void this.ask({
        title: words.shortcuts,
        body: "shortcuts",
        actions: [{ value: "close", label: words.close, tone: "primary" }],
      });
    else if (command === "about")
      void this.ask({
        title: words.about,
        text: desktop ? words.aboutDesktop : words.aboutBrowser,
        body: "about",
        actions: [{ value: "close", label: words.close, tone: "primary" }],
      });
  }

  // --- Starting ---
  /** Waits for Python, then opens the photo the desktop app was started with, if any. */
  async start(): Promise<void> {
    this.engine.onStatus = (text) => this.status(text);
    try {
      const versions = await this.engine.ready;
      this.set({ versions, state: "empty" });
    } catch (error) {
      this.set({ state: "failed", failure: message(error) });
      return;
    }
    const first = await this.engine.startup?.().catch((error: unknown) => {
      this.show(fromEngine(t(), message(error)), "error");
      return null;
    });
    if (first) await this.open(first);
  }

  // --- Opening ---
  /** Opens a photo or a project, from the app's own file dialog or the browser's picker. */
  async choose(): Promise<void> {
    if (!(await this.confirmDiscard())) return;
    const choose = this.engine.choose?.bind(this.engine);
    if (!choose) {
      this.pickFile();
      return;
    }
    await this.guard(async () => {
      const opened = await choose();
      if (opened) await this.open(opened);
    });
  }

  private pickFile: () => void = () => {};

  /** Sets how to open the browser's file picker: App's hidden file input. */
  setFilePicker(pick: () => void): void {
    this.pickFile = pick;
  }

  /** Opens a photo or project file, picked or dropped. */
  async openFile(file: File): Promise<void> {
    if (!(await this.confirmDiscard())) return;
    await this.guard(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const opened = isProject(file.name)
        ? await this.engine.openProject(bytes)
        : await this.engine.openPhoto(file.name, bytes);
      await this.open(opened);
    });
  }

  /** Opens one of the sample photos. */
  async openSample(sample: Sample): Promise<void> {
    if (!(await this.confirmDiscard())) return;
    await this.guard(async () => {
      const url = `${this.options.base}samples/${sample.id}.webp`;
      const bytes = await this.options.fetchBytes(url);
      await this.open(await this.engine.openPhoto(`${sample.id}.webp`, bytes));
    });
  }

  private async open(opened: Opened): Promise<void> {
    const doc = opened.document ?? emptyDocument(opened.width, opened.height);
    this.history.reset(doc);
    this.savedDoc = doc;
    this.stage.setPhoto(opened.name, doc);
    this.stage.setTool("select");
    this.set({
      state: "editing",
      photoName: opened.name,
      region: null,
      layer: doc.layers.at(-1)?.id ?? null,
    });
    this.requestPreview();
    const [original, thumbnails] = await Promise.all([
      this.engine.original(),
      this.engine.thumbnails(),
    ]);
    this.originalUrl = swapUrl(this.originalUrl, original);
    this.stage.showOriginal(this.originalUrl);
    for (const url of Object.values(this.state.thumbnails))
      URL.revokeObjectURL(url);
    this.set({
      thumbnails: Object.fromEntries(
        Object.entries(thumbnails).map(([effect, blob]) => [
          effect,
          URL.createObjectURL(blob),
        ]),
      ),
    });
    // A new photo starts with its faces found. A project keeps the regions it was saved with.
    if (!opened.document) await this.findFaces(true);
  }

  /** Asks before throwing away unsaved edits. True when it is fine to go on. */
  private async confirmDiscard(): Promise<boolean> {
    if (!this.snapshot.unsaved) return true;
    const words = t().editor;
    const answer = await this.ask({
      title: words.discardTitle,
      text: words.discardText(this.state.photoName),
      actions: [
        { value: "keep", label: words.keep },
        { value: "discard", label: words.discard, tone: "danger" },
      ],
    });
    return answer === "discard";
  }

  // --- Editing ---
  /** Makes a change to the open document, records it, publishes it, and asks for a preview. */
  private edit(
    change: (doc: MaskDocument) => MaskDocument,
    key: string | null = null,
  ): void {
    if (!this.doc) return;
    this.history.push(change(this.doc), key);
    this.publish();
    this.requestPreview();
  }

  /** Selects a region, or none, and shows the regions on a phone. */
  selectRegion = (id: string | null): void => {
    this.set(id ? { region: id, tab: "regions" } : { region: null });
  };

  /** Opens a layer's controls, or closes them with null. */
  selectLayer(id: string | null): void {
    this.set({ layer: id });
  }

  /** Shows one block of the panel on a phone. */
  showTab(tab: PanelTab): void {
    this.set({ tab });
  }

  private drawRegion(shape: Shape, box: Box): void {
    const doc = this.doc;
    if (!doc) return;
    const id = nextId("r", doc.regions);
    const region = { id, shape, ...box, feather: 0 };
    region.feather =
      Math.round(featherFromPercent(region, DRAWN_FEATHER) * 10) / 10;
    this.state = { ...this.state, region: id };
    this.edit((current) => addRegions(current, [region]));
    this.setTool("select");
  }

  /** Gives a region another shape. */
  regionShape(id: string, shape: Shape): void {
    this.edit((doc) => updateRegion(doc, id, { shape }));
  }

  /** Removes a region, and lets go of it if it was selected. */
  removeRegion(id: string): void {
    if (this.state.region === id) this.state = { ...this.state, region: null };
    this.edit((doc) => removeRegion(doc, id));
  }

  /** Sets a region's soft edge. live is true while the slider moves, false once it is let go. */
  regionFeather(id: string, percent: number, live: boolean): void {
    const region = this.doc?.regions.find((r) => r.id === id);
    if (!region) return;
    const feather = Math.round(featherFromPercent(region, percent) * 10) / 10;
    this.slide(
      (doc) => updateRegion(doc, id, { feather }),
      `feather:${id}`,
      live,
    );
  }

  /** Sets a layer's amount. live is true while the slider moves, false once it is let go. */
  layerAmount(id: string, amount: number, live: boolean): void {
    this.slide((doc) => updateLayer(doc, id, { amount }), `amount:${id}`, live);
  }

  /** A slider's change: one step to undo for the whole drag, sealed when it is let go. */
  private slide(
    change: (doc: MaskDocument) => MaskDocument,
    key: string,
    live: boolean,
  ): void {
    if (!this.doc) return;
    this.history.push(change(this.doc), key);
    if (!live) this.history.seal();
    this.publish();
    this.requestPreview();
  }

  /** Adds a layer with this effect, on top, and opens it. */
  addLayer(effect: Effect): void {
    if (!this.doc) return;
    const next = addLayer(this.doc, effect);
    this.state = {
      ...this.state,
      layer: next.layers.at(-1)?.id ?? null,
      tab: "layers",
    };
    this.edit(() => next);
  }

  /** Sets where a layer works: outside or inside its regions, or everywhere. */
  layerArea(id: string, area: Area): void {
    this.edit((doc) => updateLayer(doc, id, { area }));
  }

  /** Adds a region to a layer, or takes it out. */
  layerRegion(layer: string, region: string): void {
    this.edit((doc) => toggleLayerRegion(doc, layer, region));
  }

  /** Shows or hides a layer. */
  layerVisible(id: string, visible: boolean): void {
    this.edit((doc) => updateLayer(doc, id, { visible }));
  }

  /** Moves a layer one place up (1) or down (-1). */
  moveLayer(id: string, step: -1 | 1): void {
    this.edit((doc) => moveLayer(doc, id, step));
  }

  /** Removes a layer. */
  removeLayer(id: string): void {
    this.state = { ...this.state, layer: null };
    this.edit((doc) => removeLayer(doc, id));
  }

  /** Looks for faces and adds a region for each. On opening it is not a step to undo. */
  async findFaces(automatic = false): Promise<void> {
    const doc = this.doc;
    if (!doc || this.state.findingFaces) return;
    this.set({ findingFaces: true });
    try {
      const faces = await this.engine.findFaces(nextRegionNumber(doc));
      // The document may have changed during the search, so the faces join the current one.
      if (faces.length > 0) {
        this.edit((current) => addRegions(current, faces));
        if (!this.options.reduceMotion)
          this.stage.revealRegions(faces.map((f) => f.id));
        this.show(t().editor.found(faces.length));
      } else if (!automatic) this.show(t().editor.noFaces);
      if (automatic) {
        // The search was part of opening, so it is not a step to undo.
        this.history.reset(this.doc);
        this.savedDoc = this.doc;
      }
    } catch (error) {
      this.show(fromEngine(t(), message(error)), "error");
    } finally {
      this.set({ findingFaces: false });
    }
  }

  private undo(): void {
    if (this.history.undo()) this.afterHistory();
  }

  private redo(): void {
    if (this.history.redo()) this.afterHistory();
  }

  /** Clears selections that point at regions or layers the restored document does not have. */
  private afterHistory(): void {
    const doc = this.doc as MaskDocument;
    const { region, layer } = this.state;
    this.set({
      region: doc.regions.some((r) => r.id === region) ? region : null,
      layer: doc.layers.some((l) => l.id === layer) ? layer : null,
    });
    this.requestPreview();
  }

  private nudge(dx: number, dy: number): void {
    const region = this.doc?.regions.find((r) => r.id === this.state.region);
    if (!region) return;
    const moved = { x: region.x + dx, y: region.y + dy };
    this.edit(
      (doc) => updateRegion(doc, region.id, moved),
      `nudge:${region.id}`,
    );
  }

  private setTool(tool: Tool): void {
    this.stage.setTool(tool);
    this.publish();
  }

  private toggleCompare(): void {
    this.stage.setCompare(!this.stage.isComparing);
    this.publish();
  }

  // --- Preview ---
  private requestPreview(): void {
    this.dirty = true;
    if (!this.rendering) void this.renderPreviews();
  }

  private async renderPreviews(): Promise<void> {
    this.rendering = true;
    const slow = window.setTimeout(() => this.set({ working: true }), SLOW);
    while (this.dirty && this.doc) {
      this.dirty = false;
      try {
        const blob = await this.engine.preview(this.doc);
        this.previewUrl = swapUrl(this.previewUrl, blob);
        this.stage.showPreview(this.previewUrl);
      } catch (error) {
        this.show(fromEngine(t(), message(error)), "error");
      }
    }
    window.clearTimeout(slow);
    this.rendering = false;
    if (this.state.working) this.set({ working: false });
  }

  // --- Saving ---
  private async save(saveAs = false): Promise<void> {
    const doc = this.doc;
    if (!doc) return;
    await this.guard(async () => {
      const saved = await this.engine.saveProject(doc, saveAs);
      if (!saved) return;
      this.savedDoc = doc;
      this.publish();
      this.show(
        saved.path
          ? t().editor.saved(saved.name)
          : t().editor.downloaded(saved.name),
      );
    });
  }

  private async exportPhoto(): Promise<void> {
    const doc = this.doc;
    if (!doc) return;
    const words = t().editor;
    const { action, choice } = readAnswer(
      await this.ask({
        title: words.exportTitle,
        text: words.exportText,
        choices: formatChoices(),
        chosen: this.settings.format,
        actions: [
          { value: "cancel", label: words.cancel },
          { value: "export", label: words.exportAction, tone: "primary" },
        ],
      }),
    );
    if (action !== "export") return;
    const format = choice as ExportFormat;
    this.settings.format = format;
    saveSettings(this.options.storage, this.settings);
    await this.guard(async () => {
      this.show(words.exporting);
      const saved = await this.engine.exportImage(doc, format);
      if (saved)
        this.show(
          saved.path
            ? words.exported(saved.name)
            : words.downloaded(saved.name),
        );
    });
  }

  private async batch(): Promise<void> {
    const doc = this.doc;
    const run = this.engine.runBatch?.bind(this.engine);
    if (!doc || !run) return;
    const hasRegions = doc.regions.length > 0;
    const words = t().editor;
    const { action, choice } = readAnswer(
      await this.ask({
        title: words.batchTitle,
        text: words.batchText,
        choices: [
          {
            value: "faces",
            label: words.batchFaces,
            note: words.batchFacesNote,
          },
          {
            value: "keep",
            label: words.batchKeep,
            note: hasRegions ? words.batchKeepNote : words.batchNoRegions,
            disabled: !hasRegions,
          },
        ],
        chosen: "faces",
        actions: [
          { value: "cancel", label: words.cancel },
          { value: "run", label: words.chooseFolders, tone: "primary" },
        ],
      }),
    );
    if (action !== "run") return;
    await this.guard(async () => {
      const result = await run(
        doc,
        this.settings.format,
        choice !== "keep",
        (step) =>
          this.show(
            words.batchStep(step.done, step.total, step.name),
            "info",
            0,
          ),
      );
      if (!result) return;
      const skipped = result.skipped.map((s) => s.name);
      this.show(
        words.batchDone(result.saved, result.folder, skipped),
        skipped.length ? "error" : "info",
        9000,
      );
    });
  }

  // --- Dialogs and messages ---
  /**
   * Asks a question in a dialog and settles with the value of the button that closed it. With
   * choices the value is "action:choice", such as "export:webp". Escape settles with null.
   */
  ask(request: DialogRequest): Promise<string | null> {
    this.answer?.(null);
    return new Promise((resolve) => {
      this.answer = resolve;
      this.set({ dialog: { ...request, id: ++this.dialogs } });
    });
  }

  /** Closes the open dialog with this answer, or null for Escape. */
  settle(value: string | null): void {
    const answer = this.answer;
    this.answer = null;
    this.set({ dialog: null });
    answer?.(value);
  }

  /** Shows a message. A time of 0 keeps it until the next one. An error stays longer. */
  show(
    text: string,
    tone: Tone = "info",
    time = tone === "error" ? 7000 : 4000,
  ): void {
    window.clearTimeout(this.messageTimer);
    this.set({ message: { text, tone, id: ++this.messages } });
    if (time > 0)
      this.messageTimer = window.setTimeout(
        () => this.set({ message: null }),
        time,
      );
  }

  /** Something slow is loading. The welcome card or the message line shows it. */
  private status(english: string | null): void {
    window.clearTimeout(this.messageTimer);
    this.set({ loading: english, message: null });
  }

  /** Runs an engine call and shows its error, if any, as a message. */
  private async guard(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.show(fromEngine(t(), message(error)), "error");
    }
  }

  // --- Language ---
  /**
   * Switches to the other language in place. The components render again from the same
   * snapshot in the new language, so the photo, the edits, their history, the zoom, and the open
   * tab all stay as they were, and nothing is asked.
   */
  switchLanguage(): void {
    const lang = other(this.state.lang);
    this.options.setLanguage(lang);
    this.stage.relabel(this.state.photoName);
    this.set({ lang });
  }

  // --- Keyboard and drops ---
  /** Turns a key press into a command, unless a dialog, a menu, or a control already took it. */
  keydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || this.state.dialog) return;
    if (
      event.target instanceof Element &&
      event.target.closest('[role="menu"], [role="dialog"]')
    )
      return;
    const command = commandFor(event, {
      mac: this.options.mac,
      editing: this.doc !== null,
      regionSelected: this.state.region !== null,
    });
    if (!command) return;
    event.preventDefault();
    this.run(command);
  }

  /** Marks the window while a file is dragged over it. */
  setDropping(on: boolean): void {
    if (this.state.dropping !== on) this.set({ dropping: on });
  }

  /** Opens a dropped file, once Python is ready for it. */
  drop(file: File | undefined): void {
    this.setDropping(false);
    if (file && this.state.state !== "starting") void this.openFile(file);
  }
}

/** The language the editor does not run in. */
export const other = (lang: Lang): Lang => (lang === "he" ? "en" : "he");

/** The text of an error of any kind. */
const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Replaces an object URL with a new one for this blob, freeing the old one. */
function swapUrl(old: string | null, blob: Blob): string {
  if (old) URL.revokeObjectURL(old);
  return URL.createObjectURL(blob);
}

/** Splits a dialog's answer, "export:webp", into its action and its choice. */
export function readAnswer(answer: string | null): {
  action: string;
  choice: string;
} {
  const [action = "", choice = ""] = (answer ?? "").split(":");
  return { action, choice };
}
