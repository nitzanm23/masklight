/**
 * MaskLight: the editor, which ties the engine, the stage, the panel and the history together.
 *
 * Every edit goes through apply(): it records the new document in the history, redraws the
 * stage and the panel, and asks the engine for a new preview. The engine renders one preview
 * at a time. If the document changed while one was being drawn, it draws once more with the
 * latest document when it finishes, so a fast slider never queues up a backlog of previews.
 *
 * Buttons and keys both arrive as command names (run()), so each command lives in one place.
 * The controls themselves are built in ui/: the chrome, the welcome card, dialogs and toasts.
 *
 * The other language is one choice in More. It builds the controls again in that language and
 * keeps everything else: the photo, the edits and their history, the zoom and the open panel.
 */

import { type Lang, fromEngine, t } from "../i18n";
import { h } from "./dom";
import type { Engine, ExportFormat, Opened } from "./engine/types";
import { isProject } from "./files";
import type { Box } from "./geometry";
import { History } from "./history";
import { commandFor } from "./keys";
import {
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
import { Panel, type PanelState } from "./panel";
import {
  formatChoices,
  type KeyValueStore,
  loadSettings,
  saveSettings,
  type Settings,
} from "./settings";
import { Stage, type Tool } from "./stage";
import { Chrome, type ChromeCommand } from "./ui/chrome";
import { readAnswer, showDialog, type DialogOptions } from "./ui/dialog";
import { aboutBody, shortcutsBody } from "./ui/help";
import { Toast } from "./ui/toast";
import { Welcome, type Sample } from "./ui/welcome";

/** Where narrow.css hides Redo from the top bar. Keep the two in step. */
const NARROW = "(max-width: 899px)";

export type { Sample } from "./ui/welcome";

export interface EditorOptions {
  engine: Engine;
  root: HTMLElement;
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

// A drawn region starts with a soft edge of this share of its half width.
const DRAWN_FEATHER = 15;

/** The editor: the engine, the stage, the panel and the history, joined by commands. */
export class Editor {
  private engine: Engine;
  private stage: Stage;
  // Built by buildControls(), which the constructor calls, and again for another language.
  private panel!: Panel;
  private chrome!: Chrome;
  private welcome!: Welcome;
  private toast = new Toast();
  private history = new History<MaskDocument | null>(null);
  /** The document as it was last opened or saved, to know when there are unsaved edits. */
  private savedDoc: MaskDocument | null = null;
  private photoName = "";
  private region: string | null = null;
  private layer: string | null = null;
  private thumbnails: Partial<Record<Effect, string>> = {};
  private previewUrl: string | null = null;
  private originalUrl: string | null = null;
  private findingFaces = false;
  private rendering = false;
  private dirty = false;
  private settings: Settings;
  private versions: Record<string, string> = {};
  private lang: Lang;
  /** Why Python did not start, if it did not, to show again in another language. */
  private failure: string | null = null;
  /** The engine's last loading message, in English, to show again in another language. */
  private loading: string | null = null;
  private app: HTMLElement;
  private fileInput: HTMLInputElement;

  constructor(private options: EditorOptions) {
    const { engine } = options;
    this.engine = engine;
    this.settings = loadSettings(options.storage);

    this.stage = new Stage({
      select: (id) => this.selectRegion(id),
      reshape: (id, box) =>
        this.edit((doc) => updateRegion(doc, id, box), `shape:${id}`),
      settle: () => this.history.seal(),
      draw: (shape, box) => this.drawRegion(shape, box),
      zoomed: (scale, fitted) => this.chrome.setZoom(scale, fitted),
    });
    this.lang = options.lang;
    this.buildControls();
    this.fileInput = h("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/webp,.masklight",
      hidden: true,
      onchange: () => {
        const file = this.fileInput.files?.[0];
        this.fileInput.value = "";
        if (file) void this.openFile(file);
      },
    });
    this.app = h(
      "div",
      { class: "app", "data-state": "starting", "data-engine": engine.kind },
      this.chrome.topBar,
      this.chrome.tools,
      h(
        "main",
        { class: "stage", id: "stage" },
        this.stage.element,
        this.welcome.element,
      ),
      this.panel.element,
      this.chrome.viewBar,
      this.toast.element,
      this.fileInput,
    );
    options.root.append(this.app);

    this.panel.showTab("layers");
    this.setTool("select");
    this.refresh();
    this.listen();
    engine.onStatus = (text) => this.status(text);
    void this.start();
  }

  /** Builds the controls that hold words, in the current language. */
  private buildControls(): void {
    const { base, mac } = this.options;
    const site = this.options.sites[this.lang];
    this.panel = new Panel({
      selectRegion: (id) => this.selectRegion(id),
      selectLayer: (id) => {
        this.layer = id;
        this.refresh();
      },
      findFaces: () => void this.findFaces(),
      regionShape: (id, shape) =>
        this.edit((doc) => updateRegion(doc, id, { shape })),
      regionFeather: (id, percent, live) =>
        this.regionFeather(id, percent, live),
      removeRegion: (id) => this.removeRegion(id),
      addLayer: (effect) => this.addLayer(effect),
      layerAmount: (id, amount, live) => this.layerAmount(id, amount, live),
      layerArea: (id, area) =>
        this.edit((doc) => updateLayer(doc, id, { area })),
      layerRegion: (layer, region) =>
        this.edit((doc) => toggleLayerRegion(doc, layer, region)),
      layerVisible: (id, visible) =>
        this.edit((doc) => updateLayer(doc, id, { visible })),
      moveLayer: (id, step) => this.edit((doc) => moveLayer(doc, id, step)),
      removeLayer: (id) => {
        this.layer = null;
        this.edit((doc) => removeLayer(doc, id));
      },
    });
    this.chrome = new Chrome({
      kind: this.engine.kind,
      base,
      site,
      mac,
      run: (command) => this.run(command),
    });
    this.welcome = new Welcome({
      kind: this.engine.kind,
      base,
      site,
      samples: this.options.samples,
      open: () => void this.choose(),
      openSample: (sample) => void this.openSample(sample),
    });
  }

  private get doc(): MaskDocument | null {
    return this.history.current;
  }

  private get unsaved(): boolean {
    return this.doc !== null && this.doc !== this.savedDoc;
  }

  /** Runs a command from a button or a key. */
  private run(command: ChromeCommand): void {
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
    else if (command === "more") void this.more();
    else if (command === "find-faces") void this.findFaces();
    else if (command === "compare") this.toggleCompare();
    else if (command === "zoom-in") this.stage.zoomStep(1);
    else if (command === "zoom-out") this.stage.zoomStep(-1);
    else if (command === "fit") this.stage.fit();
    else if (command === "actual-size") this.stage.setZoom(1);
    else if (command === "remove-region" && this.region)
      this.removeRegion(this.region);
    else if (command === "clear") {
      this.setTool("select");
      this.selectRegion(null);
    }
  }

  // --- Starting ---
  private async start(): Promise<void> {
    try {
      this.versions = await this.engine.ready;
    } catch (error) {
      this.app.dataset.state = "failed";
      this.failure = message(error);
      this.welcome.setNote(t().editor.pythonFailed(this.failure));
      return;
    }
    this.app.dataset.state = "empty";
    this.welcome.setNote(null);
    this.refresh();
    const first = await this.engine.startup?.().catch((error: unknown) => {
      this.toast.show(fromEngine(t(), message(error)), "error");
      return null;
    });
    if (first) await this.open(first);
  }

  // --- Opening ---
  private async choose(): Promise<void> {
    if (!(await this.confirmDiscard())) return;
    const choose = this.engine.choose?.bind(this.engine);
    if (!choose) {
      this.fileInput.click();
      return;
    }
    await this.guard(async () => {
      const opened = await choose();
      if (opened) await this.open(opened);
    });
  }

  private async openFile(file: File): Promise<void> {
    if (!(await this.confirmDiscard())) return;
    await this.guard(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const opened = isProject(file.name)
        ? await this.engine.openProject(bytes)
        : await this.engine.openPhoto(file.name, bytes);
      await this.open(opened);
    });
  }

  private async openSample(sample: Sample): Promise<void> {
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
    this.photoName = opened.name;
    this.region = null;
    this.layer = doc.layers.at(-1)?.id ?? null;
    this.app.dataset.state = "editing";
    this.stage.setPhoto(opened.name, doc);
    this.setTool("select");
    this.chrome.setTitle(opened.name, opened.width, opened.height);
    this.refresh();
    this.requestPreview();
    const [original, thumbnails] = await Promise.all([
      this.engine.original(),
      this.engine.thumbnails(),
    ]);
    this.originalUrl = swapUrl(this.originalUrl, original);
    this.stage.showOriginal(this.originalUrl);
    for (const url of Object.values(this.thumbnails)) URL.revokeObjectURL(url);
    this.thumbnails = Object.fromEntries(
      Object.entries(thumbnails).map(([effect, blob]) => [
        effect,
        URL.createObjectURL(blob),
      ]),
    );
    this.refresh();
    // A new photo starts with its faces found. A project keeps the regions it was saved with.
    if (!opened.document) await this.findFaces(true);
  }

  /** Asks before throwing away unsaved edits. True when it is fine to go on. */
  private async confirmDiscard(): Promise<boolean> {
    if (!this.unsaved) return true;
    const words = t().editor;
    const answer = await this.dialog({
      title: words.discardTitle,
      text: words.discardText(this.photoName),
      actions: [
        { value: "keep", label: words.keep },
        { value: "discard", label: words.discard, tone: "danger" },
      ],
    });
    return answer === "discard";
  }

  // --- Editing ---
  /** Makes a change to the open document, records it, redraws, and asks for a preview. */
  private edit(
    change: (doc: MaskDocument) => MaskDocument,
    key: string | null = null,
  ): void {
    if (!this.doc) return;
    this.history.push(change(this.doc), key);
    this.refresh();
    this.requestPreview();
  }

  private selectRegion(id: string | null): void {
    this.region = id;
    if (id) this.panel.showTab("regions");
    this.refresh();
  }

  private drawRegion(shape: Shape, box: Box): void {
    const doc = this.doc;
    if (!doc) return;
    const id = nextId("r", doc.regions);
    const region = { id, shape, ...box, feather: 0 };
    region.feather =
      Math.round(featherFromPercent(region, DRAWN_FEATHER) * 10) / 10;
    this.region = id;
    this.edit((current) => addRegions(current, [region]));
    this.setTool("select");
  }

  private removeRegion(id: string): void {
    if (this.region === id) this.region = null;
    this.edit((doc) => removeRegion(doc, id));
  }

  private regionFeather(id: string, percent: number, live: boolean): void {
    const doc = this.doc;
    const region = doc?.regions.find((r) => r.id === id);
    if (!doc || !region) return;
    const feather = Math.round(featherFromPercent(region, percent) * 10) / 10;
    this.history.push(updateRegion(doc, id, { feather }), `feather:${id}`);
    this.afterSlider(live);
  }

  private layerAmount(id: string, amount: number, live: boolean): void {
    if (!this.doc) return;
    this.history.push(updateLayer(this.doc, id, { amount }), `amount:${id}`);
    this.afterSlider(live);
  }

  /** While a slider moves only the stage and the preview update. Letting go redraws the panel. */
  private afterSlider(live: boolean): void {
    if (live) this.stage.setDocument(this.doc as MaskDocument, this.region);
    else {
      this.history.seal();
      this.refresh();
    }
    this.requestPreview();
  }

  private addLayer(effect: Effect): void {
    if (!this.doc) return;
    const next = addLayer(this.doc, effect);
    this.layer = next.layers.at(-1)?.id ?? null;
    this.panel.showTab("layers");
    this.edit(() => next);
  }

  private async findFaces(automatic = false): Promise<void> {
    const doc = this.doc;
    if (!doc || this.findingFaces) return;
    this.findingFaces = true;
    this.refresh();
    try {
      const faces = await this.engine.findFaces(nextRegionNumber(doc));
      // The document may have changed during the search, so the faces join the current one.
      if (faces.length > 0) {
        this.edit((current) => addRegions(current, faces));
        if (!this.options.reduceMotion)
          this.stage.revealRegions(faces.map((f) => f.id));
        this.toast.show(t().editor.found(faces.length));
      } else if (!automatic) this.toast.show(t().editor.noFaces);
      if (automatic) {
        // The search was part of opening, so it is not a step to undo.
        this.history.reset(this.doc);
        this.savedDoc = this.doc;
      }
    } catch (error) {
      this.toast.show(fromEngine(t(), message(error)), "error");
    } finally {
      this.findingFaces = false;
      this.refresh();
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
    if (!doc.regions.some((r) => r.id === this.region)) this.region = null;
    if (!doc.layers.some((l) => l.id === this.layer)) this.layer = null;
    this.refresh();
    this.requestPreview();
  }

  private nudge(dx: number, dy: number): void {
    const region = this.doc?.regions.find((r) => r.id === this.region);
    if (!region) return;
    const moved = { x: region.x + dx, y: region.y + dy };
    this.edit(
      (doc) => updateRegion(doc, region.id, moved),
      `nudge:${region.id}`,
    );
  }

  // --- Preview ---
  private requestPreview(): void {
    this.dirty = true;
    if (!this.rendering) void this.renderPreviews();
  }

  private async renderPreviews(): Promise<void> {
    this.rendering = true;
    const slow = window.setTimeout(
      () => this.app.classList.add("working"),
      180,
    );
    while (this.dirty && this.doc) {
      this.dirty = false;
      try {
        const blob = await this.engine.preview(this.doc);
        this.previewUrl = swapUrl(this.previewUrl, blob);
        this.stage.showPreview(this.previewUrl);
      } catch (error) {
        this.toast.show(fromEngine(t(), message(error)), "error");
      }
    }
    window.clearTimeout(slow);
    this.app.classList.remove("working");
    this.rendering = false;
  }

  // --- Saving ---
  private async save(saveAs = false): Promise<void> {
    const doc = this.doc;
    if (!doc) return;
    await this.guard(async () => {
      const saved = await this.engine.saveProject(doc, saveAs);
      if (!saved) return;
      this.savedDoc = doc;
      this.toast.show(
        saved.path
          ? t().editor.saved(saved.name)
          : t().editor.downloaded(saved.name),
      );
      this.refresh();
    });
  }

  private async exportPhoto(): Promise<void> {
    const doc = this.doc;
    if (!doc) return;
    const words = t().editor;
    const { action, choice } = readAnswer(
      await this.dialog({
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
      this.toast.show(words.exporting);
      const saved = await this.engine.exportImage(doc, format);
      if (saved)
        this.toast.show(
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
      await this.dialog({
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
          this.toast.show(
            words.batchStep(step.done, step.total, step.name),
            "info",
            0,
          ),
      );
      if (!result) return;
      const skipped = result.skipped.map((s) => s.name);
      this.toast.show(
        words.batchDone(result.saved, result.folder, skipped),
        skipped.length ? "error" : "info",
        9000,
      );
    });
  }

  // --- The interface ---
  private refresh(): void {
    const doc = this.doc;
    const state: PanelState = {
      doc,
      region: this.region,
      layer: this.layer,
      thumbnails: this.thumbnails,
      findingFaces: this.findingFaces,
    };
    this.panel.render(state);
    if (doc) this.stage.setDocument(doc, this.region);
    const ready =
      this.app.dataset.state !== "starting" &&
      this.app.dataset.state !== "failed";
    const editing = doc !== null;
    this.chrome.enable("undo", this.history.canUndo);
    this.chrome.enable("redo", this.history.canRedo);
    this.chrome.enable("open", ready);
    this.chrome.enable("more", ready);
    for (const name of [
      "save",
      "export",
      "compare",
      "zoom-in",
      "zoom-out",
      "fit",
    ])
      this.chrome.enable(name, editing);
    this.chrome.enableTools(editing);
    this.app.classList.toggle("unsaved", this.unsaved);
  }

  private setTool(tool: Tool): void {
    this.stage.setTool(tool);
    this.chrome.setTool(tool);
  }

  private toggleCompare(): void {
    const on = !this.stage.isComparing;
    this.stage.setCompare(on);
    this.chrome.setComparing(on);
  }

  /** Something slow is loading. Shown on the welcome card, or as a message while editing. */
  private status(english: string | null): void {
    this.loading = english;
    const text = english && fromEngine(t(), english);
    if (!this.doc) this.welcome.setNote(text ? `${text}.` : null);
    else if (text) this.toast.show(`${text}.`, "info", 0);
    else this.toast.hide();
  }

  private async more(): Promise<void> {
    const desktop = this.engine.kind === "desktop";
    const editing = this.doc !== null;
    // On narrow screens the top bar has no room for Redo, so it waits here, for touch too.
    const narrow = matchMedia(NARROW).matches;
    const words = t().editor;
    const answer = await this.dialog({
      title: words.more,
      menu: true,
      actions: [
        ...(narrow && editing && this.history.canRedo
          ? [{ value: "redo", label: t().chrome.redo }]
          : []),
        ...(desktop && editing
          ? [
              { value: "save-as", label: words.saveAs },
              { value: "batch", label: words.batch },
            ]
          : []),
        ...(desktop ? [] : [{ value: "desktop", label: words.getDesktop }]),
        { value: "shortcuts", label: words.shortcuts },
        { value: "about", label: words.about },
        {
          value: "language",
          label: t().otherLanguage,
          lang: other(this.lang),
        },
      ],
    });
    if (answer === "redo") this.redo();
    else if (answer === "language") this.switchLanguage();
    else if (answer === "save-as") await this.save(true);
    else if (answer === "batch") await this.batch();
    else if (answer === "desktop")
      window.location.href = `${this.options.sites[this.lang]}#download`;
    else if (answer === "shortcuts")
      await this.dialog({
        title: words.shortcuts,
        body: shortcutsBody(this.options.mac),
        actions: [{ value: "close", label: words.close, tone: "primary" }],
      });
    else if (answer === "about")
      await this.dialog({
        title: words.about,
        text: desktop ? words.aboutDesktop : words.aboutBrowser,
        body: aboutBody(this.versions),
        actions: [{ value: "close", label: words.close, tone: "primary" }],
      });
  }

  /**
   * Switches to the other language in place. The controls that hold words are built again and
   * take the places of the old ones, then get back what they showed: the tool, the compare view,
   * the zoom, the photo's name, the open panel tab and any loading message. The photo, the edits
   * and their history live outside the controls, so nothing is lost and nothing is asked.
   */
  private switchLanguage(): void {
    this.lang = other(this.lang);
    this.options.setLanguage(this.lang);
    const old = this.chrome;
    const tab = this.panel.currentTab;
    const panel = this.panel.element;
    const welcome = this.welcome.element;
    this.buildControls();
    old.topBar.replaceWith(this.chrome.topBar);
    old.tools.replaceWith(this.chrome.tools);
    old.viewBar.replaceWith(this.chrome.viewBar);
    panel.replaceWith(this.panel.element);
    welcome.replaceWith(this.welcome.element);

    this.panel.showTab(tab);
    this.chrome.setTool(this.stage.tool);
    this.chrome.setComparing(this.stage.isComparing);
    const doc = this.doc;
    if (doc) {
      this.chrome.setTitle(this.photoName, doc.width, doc.height);
      this.chrome.setZoom(this.stage.scale, this.stage.fitted);
    }
    this.stage.relabel(this.photoName);
    if (this.failure !== null)
      this.welcome.setNote(t().editor.pythonFailed(this.failure));
    else this.status(this.loading);
    this.refresh();
    // The More button that opened the switch is gone, so focus goes to the new one.
    this.chrome.focus("more");
  }

  private dialog(options: DialogOptions): Promise<string | null> {
    return showDialog(this.app, options);
  }

  /** Runs an engine call and shows its error, if any, as a message. */
  private async guard(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.toast.show(fromEngine(t(), message(error)), "error", 7000);
    }
  }

  // --- Keyboard, drag and drop ---
  private listen(): void {
    window.addEventListener("keydown", (event) => {
      if (this.app.querySelector("dialog[open]")) return;
      const command = commandFor(event, {
        mac: this.options.mac,
        editing: this.doc !== null,
        regionSelected: this.region !== null,
      });
      if (!command) return;
      event.preventDefault();
      this.run(command);
    });
    window.addEventListener("dragover", (event) => {
      event.preventDefault();
      this.app.classList.add("dropping");
    });
    window.addEventListener("dragleave", (event) => {
      if (!event.relatedTarget) this.app.classList.remove("dropping");
    });
    window.addEventListener("drop", (event) => {
      event.preventDefault();
      this.app.classList.remove("dropping");
      const file = event.dataTransfer?.files[0];
      if (file && this.app.dataset.state !== "starting")
        void this.openFile(file);
    });
    window.addEventListener("beforeunload", (event) => {
      if (this.engine.kind === "browser" && this.unsaved)
        event.preventDefault();
    });
  }
}

/** The language the editor does not run in. */
const other = (lang: Lang): Lang => (lang === "he" ? "en" : "he");

/** The text of an error of any kind. */
const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Replaces an object URL with a new one for this blob, freeing the old one. */
function swapUrl(old: string | null, blob: Blob): string {
  if (old) URL.revokeObjectURL(old);
  return URL.createObjectURL(blob);
}
