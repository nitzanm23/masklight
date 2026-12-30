// @vitest-environment happy-dom
/**
 * MaskLight: page tests.
 *
 * The two pages' heads and the product page's links: titles, sharing tags, icons, and the
 * download links the release workflow fills.
 */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const parse = (file: string) =>
  new DOMParser().parseFromString(readFileSync(file, "utf8"), "text/html");

const pages = {
  site: { file: "index.html", url: "https://nitzanm23.github.io/masklight/" },
  app: {
    file: "app/index.html",
    url: "https://nitzanm23.github.io/masklight/app/",
  },
};

describe.each(Object.entries(pages))("the %s page", (_, { file, url }) => {
  const page = parse(file);
  const meta = (name: string) =>
    page
      .querySelector(`meta[name="${name}"], meta[property="${name}"]`)
      ?.getAttribute("content");

  it("has a title in the brand's form, up to 60 characters", () => {
    expect(page.title).toMatch(/^MaskLight \| /);
    expect(page.title.length).toBeLessThanOrEqual(60);
    expect(meta("og:title")).toBe(page.title);
  });

  it("has its description, author, theme color, and canonical address", () => {
    expect(meta("description")?.length).toBeGreaterThan(80);
    expect(meta("author")).toBe("NM Dev · Nitzan Mizrachi");
    expect(meta("theme-color")).toBe("#0b0d12");
    expect(
      page.querySelector('link[rel="canonical"]')?.getAttribute("href"),
    ).toBe(url);
    expect(meta("og:url")).toBe(url);
    expect(meta("og:image")).toBe(
      "https://nitzanm23.github.io/masklight/og-image.jpg",
    );
    expect(meta("twitter:card")).toBe("summary_large_image");
  });

  it("lists the icons in order: ico, SVG, then the touch icon", () => {
    const icons = [
      ...page.querySelectorAll(
        'link[rel="icon"], link[rel="apple-touch-icon"]',
      ),
    ];
    expect(
      icons.map((link) => link.getAttribute("href")?.split("/").pop()),
    ).toEqual(["favicon.ico", "favicon.svg", "apple-touch-icon.png"]);
    expect(icons[0]?.getAttribute("sizes")).toBe("32x32");
  });
});

describe("the product page", () => {
  const page = parse("index.html");

  it("links every installer under its stable name in the latest release", () => {
    const links = [
      ...page.querySelectorAll<HTMLAnchorElement>(".platform a"),
    ].map((a) => a.getAttribute("href"));
    const latest =
      "https://github.com/nitzanm23/masklight/releases/latest/download/";
    expect(links).toEqual([
      `${latest}MaskLight-macOS-AppleSilicon.dmg`,
      `${latest}MaskLight-macOS-Intel.dmg`,
      `${latest}MaskLight-Windows-Setup.exe`,
    ]);
  });

  it("shows the logo in the header with the name on the link, and the footer lines", () => {
    const brand = page.querySelector(".site-header .brand");
    expect(brand?.getAttribute("aria-label")).toBe("MaskLight home");
    expect(brand?.querySelector("img")?.getAttribute("alt")).toBe("");
    const footer = [...page.querySelectorAll(".site-footer p")].map((p) =>
      p.textContent?.replace(/\s+/g, " ").trim(),
    );
    expect(footer[0]).toBe("Desktop and web app · Portfolio demonstration");
    expect(footer[1]).toMatch(/^© \d{4} MaskLight\. Built by NM Dev\.$/);
  });

  it("has a before and after that works as a plain slider without the script", () => {
    const range = page.querySelector<HTMLInputElement>("[data-compare-range]");
    expect(range?.type).toBe("range");
    expect(range?.getAttribute("aria-label")).toContain("Before and after");
  });
});

describe("the version", () => {
  it("is the same in the Python package, its pyproject, and package.json", () => {
    const pyproject = /^version = "(.+)"$/m.exec(
      readFileSync("python/pyproject.toml", "utf8"),
    );
    const init = /__version__ = "(.+)"/.exec(
      readFileSync("python/src/masklight/__init__.py", "utf8"),
    );
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
      version: string;
    };
    expect(pyproject?.[1]).toBe(pkg.version);
    expect(init?.[1]).toBe(pkg.version);
  });
});
