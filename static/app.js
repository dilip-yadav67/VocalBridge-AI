import { FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
const $ = (i) => document.getElementById(i);
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

/* settings + history */
let S = { lang: "auto", vlang: "en-US", rate: 0.95, sens: 5, speak: true };
try { Object.assign(S, JSON.parse(localStorage.getItem("vb_s") || "{}")); } catch (e) {}
let hist = [];
try { hist = JSON.parse(localStorage.getItem("vb_h") || "[]"); } catch (e) {}
const saveS = () => { try { localStorage.setItem("vb_s", JSON.stringify(S)); } catch (e) {} };
const saveH = () => { try { localStorage.setItem("vb_h", JSON.stringify(hist.slice(0, 100))); } catch (e) {} };
["lang", "vlang"].forEach((k) => { $(k).value = S[k]; $(k).onchange = () => { S[k] = $(k).value; saveS(); }; });
[["rate", "rv"], ["sens", "sv"]].forEach(([k, l]) => { $(k).value = S[k]; $(l).textContent = S[k]; $(k).oninput = () => { S[k] = +$(k).value; $(l).textContent = S[k]; saveS(); }; });
$("speak").checked = S.speak; $("speak").onchange = () => { S.speak = $("speak").checked; saveS(); };

/* navigation */
function route() {
  const h = (location.hash || "#live").slice(1);
  document.querySelectorAll(".view").forEach((e) => e.classList.toggle("on", e.id === "v-" + (document.getElementById("v-" + h) ? h : "live")));
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + h));
}
addEventListener("hashchange", route); route();

function drawHist() {
  const t = $("ht"); t.innerHTML = "";
  hist.forEach((h) => { const r = document.createElement("tr"); r.innerHTML = "<td></td><td></td><td></td>"; r.children[0].textContent = h.t; r.children[1].textContent = h.text; r.children[2].textContent = h.conf; t.appendChild(r); });
  $("he").style.display = hist.length ? "none" : "block";
}
$("clr").onclick = () => { hist = []; saveH(); drawHist(); };
drawHist();

function speakText(t) {
  if (!S.speak) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = S.vlang; u.rate = S.rate; speechSynthesis.speak(u); } catch (e) {}
}

/* camera + mouth tracking */
const video = $("video"), ov = $("ov"), octx = ov.getContext("2d");
const crop = document.createElement("canvas"); crop.width = 240; crop.height = 160;
const cctx = crop.getContext("2d");
let lm = null, stream = null, running = false, busy = false;
let win = [], rec = false, frames = [], lastCap = 0, lastActive = 0;
let n1 = 0, n2 = 0;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function mouthBox(p, W, H) {
  const ids = [61, 291, 0, 17, 13, 14];
  const xs = ids.map((i) => p[i].x * W), ys = ids.map((i) => p[i].y * H);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let w = (x1 - x0) * 1.7, h = w * 2 / 3;
  if (h < (y1 - y0) * 1.8) { h = (y1 - y0) * 1.8; w = h * 1.5; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function capture(p) {
  const W = video.videoWidth, H = video.videoHeight, b = mouthBox(p, W, H);
  cctx.drawImage(video, b.x, b.y, b.w, b.h, 0, 0, 240, 160);
  frames.push(crop.toDataURL("image/jpeg", 0.7));
}

async function finish() {
  rec = false;
  const got = frames; frames = [];
  if (got.length < 5) { $("status").textContent = "Too short, ignored. Try a full sentence."; return; }
  const step = got.length / Math.min(14, got.length);
  const pick = []; for (let i = 0; i < Math.min(14, got.length); i++) pick.push(got[Math.floor(i * step)]);
  const c = $("crops"); c.innerHTML = "";
  pick.forEach((s) => { const im = new Image(); im.src = s; c.appendChild(im); });
  busy = true; $("status").textContent = "AI is reading your lips…";
  const t0 = performance.now();
  try {
    const r = await fetch("/api/lipread", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ frames: pick, lang: S.lang }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Request failed");
    n2 += pick.length; $("n2").textContent = n2; $("n3").textContent = Math.round(performance.now() - t0) + " ms";
    if (d.text) {
      n1++; $("n1").textContent = n1;
      $("result").textContent = d.text; $("conf").textContent = "Confidence: " + d.confidence;
      hist.unshift({ t: new Date().toLocaleTimeString(), text: d.text, conf: d.confidence }); saveH(); drawHist();
      speakText(d.text); $("status").textContent = "Done. Mouth the next sentence when ready.";
    } else {
      $("result").textContent = "–"; $("conf").textContent = "";
      $("status").textContent = "The AI could not read that clearly. Try again slower, with better light.";
    }
  } catch (e) { $("status").textContent = "Error: " + e.message; }
  busy = false;
}

function loop() {
  if (!running) return;
  if (video.readyState >= 2) {
    const now = performance.now();
    const res = lm.detectForVideo(video, now);
    ov.width = video.videoWidth; ov.height = video.videoHeight; octx.clearRect(0, 0, ov.width, ov.height);
    const p = res.faceLandmarks && res.faceLandmarks[0];
    if (!p) { $("meter").style.width = "0"; if (!rec && !busy) $("status").textContent = "No face found. Look at the camera."; }
    else {
      const open = dist(p[13], p[14]) / dist(p[61], p[291]);
      win.push({ t: now, o: open }); win = win.filter((s) => now - s.t < 600);
      const os = win.map((s) => s.o), act = Math.max(...os) - Math.min(...os);
      const thr = 0.045 - S.sens * 0.003;
      $("meter").style.width = Math.min(100, (act / (thr * 3)) * 100) + "%";
      const b = mouthBox(p, ov.width, ov.height);
      octx.strokeStyle = rec ? "#4ade80" : "#22d3ee"; octx.lineWidth = 3; octx.strokeRect(b.x, b.y, b.w, b.h);
      if (!busy) {
        if (act > thr) {
          if (!rec) { rec = true; frames = []; $("status").textContent = "Reading mouth movement…"; }
          lastActive = now;
        }
        if (rec) {
          if (now - lastCap > 110 && frames.length < 60) { capture(p); lastCap = now; }
          if (now - lastActive > 800) finish();
        } else if (!busy) $("status").textContent = "Ready. Mouth a short sentence.";
      }
    }
  }
  requestAnimationFrame(loop);
}

$("start").onclick = async () => {
  $("start").disabled = true; $("status").textContent = "Loading face model…";
  try {
    if (!lm) {
      const fs = await FilesetResolver.forVisionTasks(WASM);
      lm = await FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL }, runningMode: "VIDEO", numFaces: 1 });
    }
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
    video.srcObject = stream; await video.play();
    try { speechSynthesis.speak(new SpeechSynthesisUtterance("")); } catch (e) {}
    running = true; $("start").hidden = true; $("stop").hidden = false; loop();
  } catch (e) { $("status").textContent = "Could not start: " + e.message; }
  $("start").disabled = false;
};
$("stop").onclick = () => {
  running = false; rec = false; frames = [];
  if (stream) stream.getTracks().forEach((t) => t.stop());
  video.srcObject = null; $("start").hidden = false; $("stop").hidden = true; $("status").textContent = "Camera is off.";
};
