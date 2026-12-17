/**
 * MaskLight: build-time types.
 *
 * Vite's own types, so import.meta.env and import.meta.glob type-check, and the flag the
 * desktop build sets.
 */

/// <reference types="vite/client" />

declare const __DESKTOP__: boolean;
