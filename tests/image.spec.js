import { test, expect } from "@playwright/test";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";

test("select, drop, convert, compare, save and clear", async ({ page }) => {
  await page.goto("./");
  await page.locator(".card").click();
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 2400;
    c.height = 600;
    c.getContext("2d").fillRect(0, 0, 500, 500);
    return c.toDataURL().split(",")[1];
  });
  const file = {
    name: "テスト.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  };
  await page
    .locator("#files")
    .setInputFiles([file, { ...file, buffer: Buffer.from("broken") }]);
  await page.evaluate((data) => {
    const dt = new DataTransfer();
    dt.items.add(
      new File(
        [Uint8Array.from(atob(data), (x) => x.charCodeAt(0))],
        "テスト.png",
        { type: "image/png" },
      ),
    );
    document
      .querySelector("#drop")
      .dispatchEvent(
        new DragEvent("drop", { dataTransfer: dt, bubbles: true }),
      );
  }, data);
  await page.click("#run");
  await expect(page.locator("#status")).toContainText("2 / 3 件");
  await expect(page.locator("article").nth(1)).toContainText("読み込めません");
  await page.locator(".preview").first().click();
  await expect(page.locator("dialog")).toContainText("1920 × 480");
  await page.click("#close");
  const download = page.waitForEvent("download");
  await page.click("#zip");
  const zip = unzipSync(await readFile(await (await download).path()));
  expect(Object.keys(zip)).toEqual(["テスト.webp", "テスト (2).webp"]);
  expect(Buffer.from(zip["テスト.webp"]).toString("ascii", 8, 12)).toBe("WEBP");
  await page.selectOption("#format", "png");
  await expect(page.locator("#zip")).toBeHidden();
  await page.click("#clear");
  await expect(page.locator("#run")).toBeDisabled();
});
test("module preserves transparency, flattens JPEG, never enlarges and adapts", async ({
  page,
}) => {
  await page.goto("./");
  const outputs = await page.evaluate(async () => {
    const { optimizeImage } = await import("./lib/image.js");
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d", { willReadFrequently: true });
    const input = () => new Promise((resolve) => c.toBlob(resolve));
    const results = [];
    for (const format of ["png", "webp", "jpg"]) {
      const r = await optimizeImage(await input(), { format });
      const bitmap = await createImageBitmap(r.blob);
      ctx.drawImage(bitmap, 0, 0);
      results.push([
        r.width,
        r.blob.type,
        ...ctx.getImageData(0, 0, 1, 1).data,
      ]);
    }
    c.width = 2000;
    c.height = 800;
    const noise = ctx.createImageData(c.width, c.height);
    for (let i = 0; i < noise.data.length; i += 4) {
      noise.data[i] = Math.random() * 256;
      noise.data[i + 3] = 255;
    }
    ctx.putImageData(noise, 0, 0);
    const r = await optimizeImage(await input(), { targetBytes: 1000 });
    return [...results, r.width, r.height];
  });
  expect(outputs).toEqual([
    [300, "image/png", 0, 0, 0, 0],
    [300, "image/webp", 0, 0, 0, 0],
    [300, "image/jpeg", 255, 255, 255, 255],
    1280,
    512,
  ]);
});
test("mobile layout", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["./", "image/"]) {
    await page.goto(path);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
  }
});
