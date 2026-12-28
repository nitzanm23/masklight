/**
 * MaskLight: which installer fits the visitor's computer.
 *
 * Phones and tablets get "other": there is no installer for them, and the web app is the way
 * in. iPads say "Macintosh" in their user agent, but also have touch, which the page checks.
 */

export type Platform = "mac" | "windows" | "other";

/** The platform for a user agent and the number of touch points the screen reports. */
export function platformOf(userAgent: string, touchPoints = 0): Platform {
  if (/iPhone|iPad|Android|Mobile/i.test(userAgent)) return "other";
  if (/Macintosh|Mac OS X/i.test(userAgent))
    return touchPoints > 1 ? "other" : "mac";
  if (/Windows/i.test(userAgent)) return "windows";
  return "other";
}
