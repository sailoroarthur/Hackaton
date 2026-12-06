import { Buffer } from "buffer/index.js";

globalThis.Buffer ??= Buffer;
await import("./main.jsx");
