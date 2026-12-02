// MediaPipe fayllarini node_modules'dan public/mediapipe ga nusxalaydi (build oldidan avtomatik ishlaydi).
// Shu tufayli katta .wasm fayllarni GitHub'ga yuklash shart emas.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "public", "mediapipe");
const legacyOut = path.join(out, "legacy");
fs.mkdirSync(legacyOut, { recursive: true });

const tasks = path.join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
for (const f of fs.readdirSync(tasks)) fs.copyFileSync(path.join(tasks, f), path.join(out, f));

const legacy = path.join(root, "node_modules", "@mediapipe", "face_mesh");
for (const f of fs.readdirSync(legacy)) {
  if (/\.(js|wasm|data|binarypb|tflite)$/.test(f)) fs.copyFileSync(path.join(legacy, f), path.join(legacyOut, f));
}
console.log("MediaPipe fayllari public/mediapipe ga nusxalandi");
