import { spawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import PptxGenJS from "pptxgenjs";

const SOURCE_URL = process.env.SLIDES_URL ??
  "http://127.0.0.1:3000/presentations/260924_MiniMaxDeveloper";
const OUTPUT = process.env.PPTX_OUTPUT
  ? path.resolve(process.env.PPTX_OUTPUT)
  : path.join(import.meta.dirname, "MiniMax-Developer-Meetup-2026.pptx");
const VIEWPORT_WIDTH = Number(process.env.PPTX_VIEWPORT_WIDTH ?? "1920");
const VIEWPORT_HEIGHT = Math.round(VIEWPORT_WIDTH * 9 / 16);
const FONT_SCALE = Number(process.env.PPTX_FONT_SCALE ?? "1");
const FONT_SCALE_MAX_PX = Number(process.env.PPTX_FONT_SCALE_MAX_PX ?? "34");
const WORK_DIR = process.env.PPTX_WORK_DIR ??
  "/private/tmp/minimax-developer-pptx";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = Number(process.env.PPTX_CDP_PORT ?? "9232");

const frames = [
  ["cover", 0],
  ["evolution", 0],
  ["agent-landscape", 0],
  ["agent-landscape", 1],
  ["agent-landscape", 2],
  ["model-landscape", 0],
  ["model-landscape", 1],
  ["model-landscape", 2],
  ["repository", 0],
  ["flow", 0],
  ["pressure", 0],
  ["setup", 0],
  ["public-work", 0],
  ["review", 0],
  ["lineage", 0],
  ["lineage", 1],
  ["lineage", 2],
  ["close", 0],
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const targets = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(
        (response) => response.json(),
      );
      const page = targets.find((target) => target.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(250);
  }
  throw new Error("Chrome DevTools endpoint did not become ready.");
}

class CdpSession {
  constructor(url) {
    this.nextId = 1;
    this.pending = new Map();
    this.socket = new WebSocket(url);
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.socket.addEventListener("open", resolve, { once: true });
      this.socket.addEventListener("error", reject, { once: true });
    });
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

async function settlePage(cdp) {
  await cdp.send("Runtime.evaluate", {
    expression: `Promise.all([
      document.fonts.ready,
      ...Array.from(document.images, (image) => image.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            image.addEventListener('load', resolve, { once: true });
            image.addEventListener('error', resolve, { once: true });
          }))
    ])`,
    awaitPromise: true,
  });
  await sleep(500);
}

async function scaleVisibleText(cdp) {
  if (FONT_SCALE <= 1) return;

  await cdp.send("Runtime.evaluate", {
    expression: `(() => {
      const scale = ${JSON.stringify(FONT_SCALE)};
      const maxPx = ${JSON.stringify(FONT_SCALE_MAX_PX)};
      const deck = document.querySelector('[class*="deck"]');
      const scene = document.querySelector('[class*="scene"]');
      if (!deck || !scene) return;
      if ((deck.dataset.currentScene || '').includes('landscape')) return;

      const deckRect = deck.getBoundingClientRect();
      const intersects = (a, b) => ({
        x: Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)),
        y: Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)),
      });
      const visible = (element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.display !== 'none'
          && style.visibility !== 'hidden'
          && Number(style.opacity) > 0
          && rect.width > 0
          && rect.height > 0;
      };
      const hasDirectText = (element) => Array.from(element.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
      );
      const candidates = Array.from(scene.querySelectorAll('*')).filter((element) => {
        if (!visible(element) || !hasDirectText(element)) return false;
        const size = Number.parseFloat(getComputedStyle(element).fontSize);
        return size >= 7 && size <= maxPx;
      });
      const originalSizes = new Map(candidates.map((element) => [
        element,
        Number.parseFloat(getComputedStyle(element).fontSize),
      ]));

      for (const element of candidates) {
        if (element.dataset.pptFontScaled === 'true') continue;
        const originalSize = originalSizes.get(element);
        const oldRect = element.getBoundingClientRect();
        const peers = candidates
          .filter((peer) => peer !== element
            && !peer.contains(element)
            && !element.contains(peer))
          .map((peer) => ({ peer, rect: peer.getBoundingClientRect() }));
        const previousFontSize = element.style.fontSize;
        element.style.fontSize = (originalSize * scale).toFixed(2) + 'px';

        const rect = element.getBoundingClientRect();
        let invalid = rect.left < deckRect.left - 1
          || rect.top < deckRect.top - 1
          || rect.right > deckRect.right + 1
          || rect.bottom > deckRect.bottom + 1;

        if (!invalid && element.clientWidth > 0 && element.clientHeight > 0) {
          invalid = element.scrollWidth > element.clientWidth + 1
            || element.scrollHeight > element.clientHeight + 1;
        }

        for (let ancestor = element.parentElement;
          !invalid && ancestor && ancestor !== scene.parentElement;
          ancestor = ancestor.parentElement) {
          const style = getComputedStyle(ancestor);
          const ancestorRect = ancestor.getBoundingClientRect();
          const clipsX = ['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowX);
          const clipsY = ['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowY);
          if ((clipsX && (rect.left < ancestorRect.left - 1 || rect.right > ancestorRect.right + 1))
            || (clipsY && (rect.top < ancestorRect.top - 1 || rect.bottom > ancestorRect.bottom + 1))) {
            invalid = true;
          }
        }

        for (const { peer, rect: oldPeerRect } of peers) {
          if (invalid || !visible(peer)) break;
          const before = intersects(oldRect, oldPeerRect);
          const after = intersects(rect, peer.getBoundingClientRect());
          if ((before.x <= 2 || before.y <= 2) && after.x > 5 && after.y > 5) {
            invalid = true;
          }
        }

        if (invalid) element.style.fontSize = previousFontSize;
        else element.dataset.pptFontScaled = 'true';
      }
    })()`,
  });
  await sleep(120);
}

async function captureFrames() {
  await rm(WORK_DIR, { recursive: true, force: true });
  await mkdir(path.join(WORK_DIR, "profile"), { recursive: true });

  const chrome = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-default-apps",
    "--disable-extensions",
    "--hide-scrollbars",
    "--no-first-run",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${path.join(WORK_DIR, "profile")}`,
    "about:blank",
  ], { stdio: "ignore" });

  try {
    const debuggerUrl = await waitForDebugger();
    const cdp = new CdpSession(debuggerUrl);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: VIEWPORT_WIDTH,
      height: VIEWPORT_HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await cdp.send("Page.navigate", { url: SOURCE_URL });
    await sleep(1800);
    await settlePage(cdp);
    await cdp.send("Runtime.evaluate", {
      expression: `(() => {
        const style = document.createElement('style');
        style.dataset.pptExport = 'true';
        style.textContent = [
          '* { animation-delay: 0s !important; animation-duration: 0.001s !important; transition: none !important; }',
          'nav[aria-label="演示导航"] { display: none !important; }',
          '[class*="deckNav"], [class*="pager"] { display: none !important; }',
          '[class*="presentationCopyEditor"], [class*="copyEditor"], [class*="editorTrigger"] { display: none !important; }',
          'button[aria-label="上一页"], button[aria-label="下一页"] { display: none !important; }'
        ].join('');
        document.head.appendChild(style);
      })()`,
    });

    for (let index = 0; index < frames.length; index += 1) {
      const [scene, build] = frames[index];
      const hash = `${scene}.${build}`;
      await cdp.send("Runtime.evaluate", {
        expression: `location.hash = ${JSON.stringify(hash)}`,
      });
      await settlePage(cdp);
      if (!scene.includes("landscape")) await scaleVisibleText(cdp);

      const currentHash = await cdp.send("Runtime.evaluate", {
        expression: "location.hash.slice(1)",
        returnByValue: true,
      });
      if (currentHash.result.value !== hash) {
        throw new Error(
          `Expected #${hash}, received #${currentHash.result.value}`,
        );
      }

      const { data } = await cdp.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
        fromSurface: true,
      });
      const file = path.join(
        WORK_DIR,
        `slide-${String(index + 1).padStart(2, "0")}.png`,
      );
      await writeFile(file, Buffer.from(data, "base64"));
      console.log(`${String(index + 1).padStart(2, "0")} ${hash}`);
    }

    cdp.close();
  } finally {
    chrome.kill("SIGTERM");
  }
}

async function buildDeck() {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "夏小雅 · 蚂蚁开源";
  pptx.company = "Ant Open Source";
  pptx.subject = "MiniMax Developer Meetup · 2026 年 9 月";
  pptx.title = "Agentic AI 趋势与田野观察：Agent 进入开源协作之后";
  pptx.lang = "zh-CN";
  pptx.theme = {
    headFontFace: "Arial",
    bodyFontFace: "Arial",
    lang: "zh-CN",
  };

  for (let index = 0; index < frames.length; index += 1) {
    const imageFile = path.join(
      WORK_DIR,
      `slide-${String(index + 1).padStart(2, "0")}.png`,
    );
    const slide = pptx.addSlide();
    slide.background = { color: "FBFAF6" };
    slide.addImage({ path: imageFile, x: 0, y: 0, w: 13.333, h: 7.5 });
  }

  await pptx.writeFile({ fileName: OUTPUT });
  console.log(OUTPUT);
}

await captureFrames();
await buildDeck();
