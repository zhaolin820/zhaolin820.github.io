import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = ["/index.html", "/cv.html", "/research.html", "/publications.html", "/software.html"];
const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 }
];

for (const viewport of viewports) {
  for (const route of pages) {
    test(`${route} is responsive at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(route);

      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("header nav")).toBeVisible();
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();

      const layout = await page.evaluate(() => {
        const toggle = document.getElementById("theme-toggle").getBoundingClientRect();
        const navLinks = document.querySelector(".nav-links").getBoundingClientRect();
        return {
          viewportWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          toggle: { left: toggle.left, right: toggle.right, top: toggle.top, bottom: toggle.bottom },
          navLinks: { left: navLinks.left, right: navLinks.right, top: navLinks.top, bottom: navLinks.bottom },
          oversizedImages: [...document.images].filter((image) => {
            // The directions row clips cards beyond its own scrollport.
            const row = image.closest(".area-grid");
            if (row && getComputedStyle(row).overflowX === "auto") {
              return image.clientWidth > image.parentElement.clientWidth
                || row.getBoundingClientRect().right > document.documentElement.clientWidth + 1;
            }
            return image.getBoundingClientRect().right > document.documentElement.clientWidth + 1;
          }).length
        };
      });

      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
      expect(layout.oversizedImages).toBe(0);
      const overlaps = layout.navLinks.right > layout.toggle.left
        && layout.navLinks.left < layout.toggle.right
        && layout.navLinks.bottom > layout.toggle.top
        && layout.navLinks.top < layout.toggle.bottom;
      expect(overlaps).toBe(false);
    });
  }
}

test("homepage directions stay in one row and scroll by card on narrow screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/index.html");
  const cards = page.locator(".area-card");
  const previous = page.getByRole("button", { name: "Previous research direction" });
  const next = page.getByRole("button", { name: "Next research direction" });

  const count = await cards.count();
  expect(count).toBeGreaterThanOrEqual(5);
  await cards.first().scrollIntoViewIfNeeded();
  if (count === 5) {
    await expect(next).toBeHidden();
    await expect(previous).toBeHidden();
  }
  const tops = await cards.evaluateAll((items) => items.map((card) => card.offsetTop));
  expect(new Set(tops).size).toBe(1);
  await expect(cards.nth(4)).toBeInViewport({ ratio: 0.99 });

  await page.setViewportSize({ width: 390, height: 844 });
  await cards.first().scrollIntoViewIfNeeded();
  await expect(previous).toBeDisabled();
  await expect(cards.last()).not.toBeInViewport();
  await next.click();
  await expect(cards.first()).not.toBeInViewport();
  await expect(cards.nth(1)).toBeInViewport({ ratio: 0.99 });
  await previous.click();
  await expect(cards.first()).toBeInViewport({ ratio: 0.99 });
  await cards.last().focus();
  await expect(cards.last()).toBeInViewport({ ratio: 0.99 });
  await expect(next).toBeDisabled();
  const destination = await cards.last().getAttribute("href");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(destination);
});

test("theme selection persists across pages", async ({ page }) => {
  await page.goto("/index.html");
  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.reload();

  const toggle = page.getByRole("button", { name: /Switch to (dark|light) mode/ });
  const before = await page.locator("html").getAttribute("data-theme");
  await toggle.click();
  const after = await page.locator("html").getAttribute("data-theme");
  expect(after).not.toBe(before);
  await expect(toggle).toHaveAttribute("aria-pressed", after === "dark" ? "true" : "false");

  await page.goto("/research.html");
  await expect(page.locator("html")).toHaveAttribute("data-theme", after);
});

test("theme safely follows the system when storage is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Storage.prototype, "getItem", { value() { throw new Error("storage disabled"); } });
    Object.defineProperty(Storage.prototype, "setItem", { value() { throw new Error("storage disabled"); } });
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/index.html");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("keyboard users reach the skip link first", async ({ page }) => {
  await page.goto("/index.html");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
});

test("all public publications are rendered without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/publications.html");
  expect(await page.locator(".publication-list > li").count()).toBeGreaterThanOrEqual(88);
  await expect(page.getByText("First Author", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Co-Author", { exact: true })).toHaveCount(2);
  await context.close();
});

test("expanding research papers leaves the main image and selected papers in place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/research.html");
  const direction = page.locator("#site-specific-learning");
  const image = direction.getByRole("img");
  const more = direction.getByRole("button", { name: /more papers/ });
  const groups = direction.locator(".research-groups");
  await page.evaluate(() => document.fonts.ready);
  const height = await image.evaluate((el) => el.offsetHeight);
  await expect(groups).toBeHidden();
  await more.press("Enter");
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(groups).toBeVisible();
  await expect(groups.getByRole("list")).toHaveCount(1);
  await expect(groups.getByRole("heading")).toHaveCount(0);
  await expect(direction.locator(".selected-papers")).toBeVisible();
  expect(await image.evaluate((el) => el.offsetHeight)).toBe(height);
  await more.press("Space");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(groups).toBeHidden();
});

test("research figures display inline", async ({ page }) => {
  await page.goto("/research.html");
  await expect(page.locator("a .research-image, button .research-image, dialog .research-image")).toHaveCount(0);
  const twins = page.locator("#wireless-digital-twins");
  await expect(twins.getByRole("link", { name: "OpenAirTwin" })).toHaveAttribute("href", "/software.html#openairtwin");
});

for (const route of ["/index.html", "/research.html"]) {
  test(`${route} plays research animations without controls and respects reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(route);
    const images = await page.locator("img[data-animation]").all();
    expect(images.length).toBeGreaterThanOrEqual(5);
    await expect(page.locator(".area-grid button, .research-figure button")).toHaveCount(0);
    for (const image of images) {
      const animation = await image.getAttribute("data-animation");
      await expect(image).toHaveAttribute("src", animation);
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => element.decode());
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const image of images) {
      await expect(image).not.toHaveAttribute("src", await image.getAttribute("data-animation"));
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((element) => element.decode());
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const image of images) {
      await expect(image).toHaveAttribute("src", await image.getAttribute("data-animation"));
    }
  });
}

test("research citations preserve full arXiv preprint labels", async ({ page }) => {
  await page.goto("/research.html");
  const labels = await page.locator(".research-paper-list cite").evaluateAll((items) =>
    items.map((item) => item.textContent.trim()).filter((text) => text.startsWith("arXiv preprint arXiv:"))
  );

  expect(labels.length).toBeGreaterThan(0);
  expect(labels).toContain("arXiv preprint arXiv:2609.18027");
  expect(labels).toContain("arXiv preprint arXiv:2607.10746");
  expect(labels.every((label) => /^arXiv preprint arXiv:\d{4}\.\d{4,5}(?:v\d+)?$/.test(label))).toBe(true);
});

test("software projects render as static, structured content", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/software.html");

  const openAirTwin = page.locator('article[aria-labelledby="openairtwin-title"]');
  await expect(openAirTwin.getByRole("heading", { name: "OpenAirTwin" })).toBeVisible();
  await expect(openAirTwin.locator(".software-actions a")).toHaveCount(4);
  await expect(openAirTwin.getByRole("link", { name: "GitHub Repository" })).toHaveAttribute("href", "https://github.com/HKUOpenSource/OpenAirTwin");

  const openAirKit = page.locator('article[aria-labelledby="openairkit-title"]');
  await expect(openAirKit.getByRole("heading", { name: "OpenAirKit" })).toBeVisible();
  await expect(openAirKit.locator(".software-actions a")).toHaveCount(4);
  await expect(openAirKit.getByRole("link", { name: "GitHub Repository" })).toHaveAttribute("href", "https://github.com/HKUOpenSource/OpenAirKit");

  const ldScripts = page.locator('script[type="application/ld+json"]');
  await expect(ldScripts).toHaveCount(2);
  const structuredItems = await ldScripts.evaluateAll((scripts) =>
    scripts.map((script) => JSON.parse(script.textContent))
  );
  expect(structuredItems.every((item) => item["@type"] === "SoftwareSourceCode")).toBe(true);
  expect(structuredItems.map((item) => item.name)).toEqual(["OpenAirTwin", "OpenAirKit"]);
  await context.close();
});

test("software logo follows the selected theme", async ({ page }) => {
  await page.goto("/software.html");
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const lightLogos = page.locator(".software-logo-light");
  const darkLogos = page.locator(".software-logo-dark");
  await expect(lightLogos).toHaveCount(2);
  await expect(darkLogos).toHaveCount(2);

  for (let i = 0; i < 2; i += 1) {
    await expect(lightLogos.nth(i)).toBeVisible();
    await expect(darkLogos.nth(i)).toBeHidden();
  }

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  for (let i = 0; i < 2; i += 1) {
    await expect(lightLogos.nth(i)).toBeHidden();
    await expect(darkLogos.nth(i)).toBeVisible();
  }
});

test("reduced motion keeps all content visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/research.html");
  const hiddenItems = await page.locator(".scroll-reveal").evaluateAll((items) =>
    items.filter((item) => getComputedStyle(item).opacity !== "1").length
  );
  expect(hiddenItems).toBe(0);
});

for (const route of pages) {
  test(`${route} has no serious accessibility violations`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(route);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact));
    expect(blocking).toEqual([]);
  });

  test(`${route} has required SEO metadata`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    await expect(page.locator(`script[src*="${"G-LJH79M478S"}"]`)).toHaveCount(1);
  });
}
