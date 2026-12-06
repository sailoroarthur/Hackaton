import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { atomicWrite, explorer, stringify } from "./release-state.mjs";
import { BACKSTOP_PROGRAM_ID } from "./instructions.mjs";

const pages = "https://sailoroarthur.github.io/Hackaton/";
const paths = ["app/public/live-config.json", "docs/evidence/release.json", "README.md", "docs/04-submission.md", "docs/05-evidence.md"];
const open = "<!-- backstop-release:start -->";
const close = "<!-- backstop-release:end -->";
const money = (raw) => `${BigInt(raw) / 1_000_000n}.${(BigInt(raw) % 1_000_000n).toString().padStart(6, "0")}`;
const run = (name, arguments_, env = process.env) => execFileSync(name, arguments_, { env, stdio: "inherit", timeout: 12 * 60_000 });
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

export function preflightGit(local) {
  const origin = git("remote", "get-url", "origin");
  assert(local ? origin.startsWith("/") : /^(https:\/\/github\.com\/|git@github\.com:)sailoroarthur\/Hackaton(?:\.git)?$/i.test(origin),
    "Unexpected release Git remote");
  assert.equal(git("branch", "--show-current"), "main", "Run go-live from the main branch");
  git("fetch", "origin", "main");
  execFileSync("git", ["merge-base", "--is-ancestor", "origin/main", "HEAD"]);
  for (const line of git("status", "--porcelain=v1").split("\n").filter(Boolean)) {
    assert(paths.includes(line.trim().slice(2).trim()) && !line.includes(" -> "), `Release requires a clean working tree: ${line}`);
  }
}

function updateSection(path, body) {
  const value = readFileSync(path, "utf8");
  const backup = `${open}\n${body}\n${close}`;
  assert(value.includes(open) && value.includes(close), `Missing release section in ${path}`);
  atomicWrite(path, value.replace(/<!-- backstop-release:start -->[\s\S]*?<!-- backstop-release:end -->/, () => backup));
}

export function renderRelease({ deployment, faucet, smoke, inventory, local }) {
  const details = { cluster: local ? "local-validator-fixture" : "devnet", programId: BACKSTOP_PROGRAM_ID.toBase58(),
    maker: smoke.maker, market: smoke.market, offers: inventory.map((offer) => offer.offer) };
  const evidence = { ...details, deployment, faucet, smoke, inventory };
  const link = (signature, title) => local ? `\`${signature}\` (${title})` : `[${title}](${explorer(signature)})`;
  const links = [link(deployment, "Deploy"), ...(faucet ? [link(faucet, "Faucet")] : []),
    ...Object.entries(smoke.signatures).map(([name, signature]) => link(signature, name)),
    ...inventory.map((offer, index) => link(offer.signature, `Maker offer ${index + 1}`))].join(" · ");
  const mode = local ? "LOCAL VALIDATOR FIXTURE · illustrative prices" : "LIVE · SOLANA DEVNET";
  const receipts = `${mode}. ${links}.`;
  atomicWrite(paths[0], stringify(details));
  atomicWrite(paths[1], stringify(evidence));
  updateSection(paths[2], `${receipts}\n\nThe exercise moved ${money(smoke.lot)} YES to the maker and ${money(smoke.payout)} test collateral to the holder. The two release offers had funded vaults when verified. [Balances and terms](docs/evidence/release.json)`);
  updateSection(paths[3], `${receipts}\n\nUse the ${local ? "REPLAY" : "LIVE"} form copy below. The confirmed exercise delivered ${money(smoke.lot)} YES and paid ${money(smoke.payout)} test collateral. The app's price-drop control is illustrative.`);
  const balances = Object.entries(smoke.beforeExercise).map(([account, before]) =>
    `| ${account} | ${money(before)} | ${money(smoke.afterExercise[account])} |`).join("\n");
  updateSection(paths[4], `${receipts}\n\nProgram \`${details.programId}\`, market \`${smoke.market}\`. [Raw balances, signatures, and offer PDAs](evidence/release.json).\n\n| Account | Before exercise | After exercise |\n|---|---:|---:|\n${balances}`);
}

export function runChecks(cli) {
  for (const check of ["build", "typecheck", "lint", "test", "build:demo"]) run("pnpm", [check]);
  run("pnpm", ["test:program"], { ...process.env, BACKSTOP_SO: process.env.BACKSTOP_LEGACY_SO ?? "target/sbfv0/backstop.so" });
  run("pnpm", ["test:maker"], { ...process.env, BACKSTOP_VALIDATOR_BIN: cli.replace(/solana$/, "solana-test-validator") });
}

export async function publishRelease(local) {
  git("add", "--", ...paths);
  if (git("diff", "--cached", "--name-only")) run("git", ["commit", "-m", "Publish verified Outcome Backstop release"]);
  const sha = git("rev-parse", "HEAD");
  if (git("rev-parse", "origin/main") !== sha) run("git", ["push", "origin", "HEAD:main"]);
  assert.equal(git("ls-remote", "origin", "refs/heads/main").split(/\s+/)[0], sha, "Release commit is absent from origin/main");
  if (local) { console.log(`PASS local Git publication ${sha}`); return; }
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const workflowRuns = JSON.parse(execFileSync("gh", ["run", "list", "--commit", sha, "--json", "name,status,conclusion,url"], { encoding: "utf8", timeout: 20_000 }));
    const checks = ["CI", "Demo page"].map(name => workflowRuns.find(check => check.name === name));
    for (const check of checks) if (check?.status === "completed") assert.equal(check.conclusion, "success", `${check.name} failed: ${check.url}`);
    if (checks.every(check => check?.conclusion === "success")) {
      const [rev, manifest] = await Promise.all(["revision.txt", "live-config.json"].map(path =>
        fetch(`${pages}${path}?sha=${sha}`, { signal: AbortSignal.timeout(8_000) }).catch(() => null)));
      if (rev?.ok && manifest?.ok && (await rev.text()).trim() === sha &&
        JSON.stringify(await manifest.json()) === JSON.stringify(JSON.parse(readFileSync(paths[0], "utf8")))) {
        console.log(`PASS LIVE Pages ${pages} (${sha})`);
        return;
      }
    }
    await delay(5_000);
  }
  throw new Error(`Pages has not served ${sha}; rerun to resume publication verification`);
}
