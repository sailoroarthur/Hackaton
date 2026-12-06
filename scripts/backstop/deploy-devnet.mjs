if (!process.argv.includes("--check")) process.argv.push("--deploy");
await import("./go-live.mjs");
