import { saveFile } from "./save.js";
import { optimizeImage, defaults } from "../lib/image.js";
import "../vendor/fflate.js";

const $ = (selector) => document.querySelector(selector);
const items = new Set();
let busy = false;
const status = $("#status");
const results = () => Array.from(items).filter((item) => item.result);
function bytes(n) {
  return n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KiB"
      : (n / 1048576).toFixed(2) + " MiB";
}
function refresh() {
  const done = results();
  $("#queue").hidden = !items.size;
  $("#count").textContent = "画像 " + items.size + " 件";
  $("#run").disabled = busy || !items.size;
  $("#zip").hidden = done.length < 2;
  for (const control of document.querySelectorAll(
    "fieldset, #pick, #clear, #zip, .remove, .thumb, .preview, .save, #single, #folder",
  ))
    control.disabled = busy;
  $("#mode").disabled = busy || $("#mode").options.length === 1;
}
function release(item) {
  if (item.result) URL.revokeObjectURL(item.url);
  item.result = null;
  item.row.querySelector(".save").hidden = item.row.querySelector(
    ".preview",
  ).hidden = true;
  item.row.querySelector("span").textContent = bytes(item.file.size);
}
function remove(item) {
  release(item);
  URL.revokeObjectURL(item.source);
  item.row.remove();
  items.delete(item);
  status.textContent = "";
}
const dialog = $("dialog");
const before = $("figure:first-child img");
const after = $("figure:last-child img");
const originalCaption = $("figure:first-child figcaption");
const resultCaption = $("figure:last-child figcaption");
let selected;

function describe(label, width, height, size) {
  return label + "　" + width + " × " + height + "　" + bytes(size);
}
function showResult(item) {
  const r = item.result;
  after.hidden = !r;
  $("#single").hidden = !!r;
  if (r) {
    after.style.setProperty("--ratio", r.width / r.height);
    after.src = item.url;
    resultCaption.textContent = describe(
      "変換後",
      r.width,
      r.height,
      r.blob.size,
    );
  } else {
    after.removeAttribute("src");
    resultCaption.textContent = "変換後";
  }
}
function compare(item) {
  selected = item;
  originalCaption.textContent = "変換前　" + bytes(item.file.size);
  before.onload = () => {
    before.style.setProperty(
      "--ratio",
      before.naturalWidth / before.naturalHeight,
    );
    originalCaption.textContent = describe(
      "変換前",
      before.naturalWidth,
      before.naturalHeight,
      item.file.size,
    );
  };
  before.src = item.source;
  showResult(item);
  dialog.showModal();
}
$("#close").onclick = () => dialog.close();
dialog.onclick = (event) => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    dialog.close();
};
dialog.onclose = () => {
  selected = null;
  before.removeAttribute("src");
  after.removeAttribute("src");
};
$("#single").onclick = () => convert([selected]);
function add(files) {
  if (busy) return;
  status.textContent = "";
  for (const file of files) {
    const row = $("template").content.firstElementChild.cloneNode(true);
    const item = { file, row, source: URL.createObjectURL(file) };
    items.add(item);
    row.querySelector("strong").textContent = file.name;
    row.querySelector("img").src = item.source;
    row.querySelector(".remove").onclick = () => {
      remove(item);
      refresh();
    };
    const thumb = row.querySelector(".thumb");
    thumb.setAttribute("aria-label", file.name + " の比較プレビュー");
    thumb.onclick = row.querySelector(".preview").onclick = () => compare(item);
    row.querySelector(".save").onclick = () =>
      save(item.name, () => item.result.blob);
    release(item);
    $("#items").append(row);
  }
  refresh();
  if (items.size) status.textContent = items.size + " 件の画像を追加済みです。";
}
$("#pick").onclick = () => $("#files").click();
$("#files").onchange = (event) => {
  add(event.target.files);
  event.target.value = "";
};
$("#clear").onclick = () => {
  items.forEach(remove);
  refresh();
};
const drop = $("#drop");
for (const type of ["dragover", "drop"])
  window.addEventListener(type, (event) => event.preventDefault());
drop.ondragover = () => drop.classList.add("active");
drop.ondragleave = () => drop.classList.remove("active");
drop.ondrop = (event) => {
  drop.classList.remove("active");
  add(event.dataTransfer.files);
};
$("fieldset").oninput = () => {
  $("#value").value = $("#quality").value;
  $("#lossy").hidden = $("#format").value === "png";
  items.forEach(release);
  status.textContent = "";
  refresh();
};
function uniqueName(name, used) {
  const safe = name.replace(/[\\/:*?"<>|]/g, "_");
  let candidate = safe;
  for (let counter = 2; used.has(candidate.toLowerCase()); counter++)
    candidate = safe.replace(/\.[^.]+$/, " (" + counter + ")$&");
  used.add(candidate.toLowerCase());
  return candidate;
}
$("#run").onclick = () => convert([...items]);
async function convert(batch) {
  const options = {
    format: $("#format").value,
    maxEdge: parseInt($("#size").value, 10),
    quality: $("#quality").valueAsNumber / 100,
    targetBytes: $("#auto").checked ? defaults.targetBytes : 0,
  };
  busy = true;
  refresh();
  let index = 0;
  const used = new Set(
    results()
      .filter((item) => !batch.includes(item))
      .map((item) => item.name.toLowerCase()),
  );
  try {
    for (const item of batch) {
      status.textContent = "変換中… " + ++index + " / " + batch.length;
      if (selected === item) resultCaption.textContent = "変換中…";
      release(item);
      const info = item.row.querySelector("span");
      try {
        const r = await optimizeImage(item.file, options);
        item.result = r;
        item.url = URL.createObjectURL(r.blob);
        item.name = uniqueName(r.name, used);
        item.row.querySelector(".save").hidden = item.row.querySelector(
          ".preview",
        ).hidden = false;
        if (selected === item) showResult(item);
        const delta = Math.round(100 * (r.blob.size / item.file.size - 1));
        info.textContent =
          bytes(item.file.size) +
          " → " +
          bytes(r.blob.size) +
          " (" +
          (delta > 0 ? "+" : "") +
          delta +
          "%) ・ " +
          r.width +
          " × " +
          r.height;
      } catch (error) {
        info.textContent = error.message;
        if (selected === item) resultCaption.textContent = error.message;
      }
    }
    const done = results();
    const total = done.reduce((sum, i) => sum + i.result.blob.size, 0);
    status.textContent =
      done.length +
      " / " +
      items.size +
      " 件を変換しました。合計 " +
      bytes(total);
  } finally {
    busy = false;
    refresh();
  }
}
async function save(name, makeBlob) {
  busy = true;
  refresh();
  try {
    status.textContent = await saveFile(name, makeBlob);
  } catch (error) {
    status.textContent =
      error.name === "AbortError"
        ? "保存をキャンセルしました。"
        : "保存できませんでした。保存先や書き込み権限、空き容量をご確認ください。";
  } finally {
    busy = false;
    refresh();
  }
}
$("#zip").onclick = () =>
  save("images.zip", async () => {
    const files = Object.create(null);
    for (const item of results())
      files[item.name] = new Uint8Array(await item.result.blob.arrayBuffer());
    return new Blob([window.fflate.zipSync(files, { level: 0 })], {
      type: "application/zip",
    });
  });
