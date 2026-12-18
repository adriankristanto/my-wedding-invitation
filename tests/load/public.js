/* global __ENV */
import http from "k6/http";
import exec from "k6/execution";
import { check } from "k6";

// Deliberately separate from the write scenarios. Never accepts a guest URL.
const origin = "https://adrianplusjosephine.com";
if (__ENV.CONFIRM_PUBLIC !== origin)
  throw new Error("Public check requires explicit confirmation");

export const options = {
  scenarios: {
    public: {
      executor: "per-vu-iterations",
      vus: 5,
      iterations: 1,
      maxDuration: "25s"
    }
  },
  maxRedirects: 0,
  thresholds: {
    checks: ["rate==1"],
    http_req_failed: ["rate==0"],
    "http_req_duration{kind:health}": ["p(95)<500"],
    iterations: ["count==5"]
  }
};

function read(path, kind, validate) {
  const response = http.get(origin + path, {
    timeout: "5s",
    headers: { "Accept-Encoding": "gzip" },
    tags: { kind }
  });
  const ok = check(response, {
    [kind]: (r) => r.status === 200 && validate(r)
  });
  if (!ok) exec.test.abort("Unexpected " + kind + " response");
  return response;
}

export function setup() {
  read("/api/health", "preflight", (r) => r.json("db") === "connected");
}

export default function () {
  const page = read("/", "page", (r) => r.body.includes('id="root"'));
  for (const extension of ["js", "css"]) {
    const match = page.body.match(
      new RegExp('"(\\/assets\\/index-[\\w-]+\\.' + extension + ')"')
    );
    if (!match) exec.test.abort("Missing entry asset");
    read(
      match[1],
      extension,
      (r) =>
        r.headers["Cache-Control"]?.includes("immutable") && r.body.length > 0
    );
  }
  read("/api/health", "health", (r) => r.json("db") === "connected");
}
