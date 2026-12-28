/**
 * MaskLight: undo and redo.
 *
 * The history keeps whole documents, which are small JSON objects, so undo is just going back
 * to the previous one. A slider sends many changes while it is dragged. Changes with the same
 * key in a row replace each other, so a whole drag is one step to undo.
 */

const LIMIT = 100;

/** Undo and redo over whole documents, with a slider's drag joined into one step. */
export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  private lastKey: string | null = null;

  constructor(private present: T) {}

  get current(): T {
    return this.present;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  /**
   * Records a change. A key joins it to the change before it when that had the same key, such
   * as "amount:l2" for every move of one layer's slider.
   */
  push(next: T, key: string | null = null): void {
    if (next === this.present) return;
    if (key === null || key !== this.lastKey) {
      this.past.push(this.present);
      if (this.past.length > LIMIT) this.past.shift();
    }
    this.present = next;
    this.future = [];
    this.lastKey = key;
  }

  /** Ends the current group, so the next change with the same key is its own step. */
  seal(): void {
    this.lastKey = null;
  }

  undo(): T | null {
    const previous = this.past.pop();
    if (previous === undefined) return null;
    this.future.push(this.present);
    this.present = previous;
    this.lastKey = null;
    return previous;
  }

  redo(): T | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(this.present);
    this.present = next;
    this.lastKey = null;
    return next;
  }

  /** Starts over from a new document, such as after opening a photo. */
  reset(present: T): void {
    this.past = [];
    this.future = [];
    this.present = present;
    this.lastKey = null;
  }
}
