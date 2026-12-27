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
    "fieldset, #pick, #clear, #zip, .remove",
  ))
    control.disabled = busy;
}
function release(item) {
  if (item.result) URL.revokeObjectURL(item.url);
  item.result = null;
  item.row.querySelector("a").hidden = item.row.querySelector(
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
function compare(item) {
  const r = item.result;
  const figures = document.querySelectorAll("figure");
  figures[0].querySelector("img").src = item.source;
  figures[1].querySelector("img").src = item.url;
  figures[0].querySelector("figcaption").textContent =
    "変換前　" +
    r.originalWidth +
    " × " +
    r.originalHeight +
    "　" +
    bytes(item.file.size);
  figures[1].querySelector("figcaption").textContent =
    "変換後　" + r.width + " × " + r.height + "　" + bytes(r.blob.size);
  $("dialog").showModal();
}
$("#close").onclick = () => $("dialog").close();
$("dialog").onclose = () =>
  document
    .querySelectorAll("figure img")
    .forEach((img) => img.removeAttribute("src"));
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
    row.querySelector(".preview").onclick = () => compare(item);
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
$("#run").onclick = async () => {
  const options = {
    format: $("#format").value,
    maxEdge: parseInt($("#size").value, 10),
    quality: $("#quality").valueAsNumber / 100,
    targetBytes: $("#auto").checked ? defaults.targetBytes : 0,
  };
  busy = true;
  refresh();
  let index = 0;
  const used = new Set();
  try {
    for (const item of items) {
      status.textContent = "変換中… " + ++index + " / " + items.size;
      release(item);
      const info = item.row.querySelector("span");
      try {
        const r = await optimizeImage(item.file, options);
        item.result = r;
        item.url = URL.createObjectURL(r.blob);
        const link = item.row.querySelector("a");
        link.href = item.url;
        link.download = uniqueName(r.name, used);
        link.hidden = item.row.querySelector(".preview").hidden = false;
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
};
$("#zip").onclick = async () => {
  busy = true;
  refresh();
  try {
    const files = Object.create(null);
    for (const item of results())
      files[item.row.querySelector("a").download] = new Uint8Array(
        await item.result.blob.arrayBuffer(),
      );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([window.fflate.zipSync(files, { level: 0 })], {
        type: "application/zip",
      }),
    );
    link.download = "images.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  } catch {
    status.textContent = "ZIP 作成に失敗しました。個別に保存してください。";
  } finally {
    busy = false;
    refresh();
  }
};
