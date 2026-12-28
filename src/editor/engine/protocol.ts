/**
 * MaskLight: the messages between the editor and the Python worker.
 *
 * Each request names a Session call and its arguments. The worker answers with the same id,
 * so the client knows which promise to settle.
 */

/** The Session calls the worker runs, by their name in the glue code. */
export type Call =
  | "open_photo"
  | "open_project"
  | "find_faces"
  | "preview"
  | "original"
  | "thumbnails"
  | "export"
  | "save_project";

export interface Request {
  id: number;
  call: Call;
  /** Strings, numbers, and photo bytes. Documents travel as JSON text. */
  args: (string | number | Uint8Array)[];
}

/** What a call returns: JSON text, file bytes, or bytes by effect name for thumbnails. */
export type Value = string | Uint8Array | Record<string, Uint8Array>;

export type Reply =
  | { kind: "ready"; versions: Record<string, string> }
  | { kind: "failed"; message: string }
  /** Something slow started or finished, such as loading OpenCV. */
  | { kind: "status"; message: string | null }
  | { kind: "result"; id: number; value: Value }
  | { kind: "error"; id: number; message: string };
