const mode = document.querySelector("#mode");
const folder = document.querySelector("#folder");
const folderName = document.querySelector("#folderName");
let directory;

if (!window.showSaveFilePicker) mode.querySelector('[value="ask"]').remove();
if (!window.showDirectoryPicker)
  mode.querySelector('[value="folder"]').remove();
if (mode.options.length === 1) {
  mode.disabled = true;
  document.querySelector("#fallback").hidden = false;
}

function updateFolder() {
  folder.hidden = mode.value !== "folder";
  folder.textContent = directory ? "フォルダを変更" : "フォルダを選択";
  folderName.textContent = folder.hidden ? "" : (directory?.name ?? "未選択");
}
async function chooseFolder() {
  directory = await window.showDirectoryPicker({ mode: "readwrite" });
  updateFolder();
}
folder.onclick = async () => {
  try {
    await chooseFolder();
  } catch (error) {
    if (error.name !== "AbortError")
      document.querySelector("#status").textContent =
        "フォルダへの書き込みを許可してください。";
  }
};
mode.onchange = () => {
  updateFolder();
  if (!folder.hidden && !directory) folder.click();
};
updateFolder();

async function newFile(dir, name) {
  for (let i = 1; ; i++) {
    const candidate =
      i === 1 ? name : name.replace(/\.[^.]+$/, " (" + i + ")$&");
    try {
      await dir.getFileHandle(candidate);
    } catch (error) {
      if (error.name === "NotFoundError")
        return dir.getFileHandle(candidate, { create: true });
      if (error.name !== "TypeMismatchError") throw error;
    }
  }
}

export async function saveFile(name, makeBlob) {
  // Open the native picker while the original click still has user activation.
  const method = mode.value;
  let handle;
  if (method === "ask") {
    handle = await window.showSaveFilePicker({ suggestedName: name });
  } else if (method === "folder" && !directory) {
    await chooseFolder();
  }
  const blob = await makeBlob();
  if (method === "download") {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    return "ダウンロードを開始しました。";
  }
  if (method === "folder") handle = await newFile(directory, name);
  const stream = await handle.createWritable();
  try {
    await stream.write(blob);
    await stream.close();
  } catch (error) {
    await stream.abort().catch(() => {});
    throw error;
  }
  return handle.name + " を保存しました。";
}
