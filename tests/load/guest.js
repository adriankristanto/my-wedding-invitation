/* global open, __ENV */
import http from "k6/http";
import exec from "k6/execution";
import { check, fail, sleep } from "k6";
import { Counter } from "k6/metrics";

const stages = {
  smoke: { vus: 1, rounds: 1, seconds: 30, offset: 0 },
  normal: { vus: 10, rounds: 5, seconds: 36, offset: 1 },
  busy: { vus: 25, rounds: 5, seconds: 60, offset: 51 },
  spike: { vus: 50, rounds: 1, seconds: 60, offset: 176 }
};
const { vus, rounds, seconds, offset } = stages[__ENV.STAGE];
const complete = new Counter("completed_guests");
export const options = {
  scenarios: {
    guests: {
      executor: "per-vu-iterations",
      vus,
      iterations: rounds,
      maxDuration: `${rounds * seconds + 30}s`
    }
  },
  maxRedirects: 0,
  systemTags: ["status", "method", "name", "scenario", "expected_response"],
  thresholds: {
    "http_req_duration{kind:api}": ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
    checks: ["rate==1"],
    completed_guests: [`count==${vus * rounds}`]
  }
};

// Only the generated fixture format is accepted. Never use a CSV URL as a target.
const origin = "https://localhost:18445";
const guests = open("/fixtures/links.csv")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [ref, name, seats, url] = line.split(",");
    const token = url?.slice((origin + "/i/").length);
    if (
      !/^G\d{3}$/.test(ref) ||
      name !== "Guest " + ref.slice(1) ||
      seats !== "2" ||
      !/^[A-Za-z0-9_-]{43}$/.test(token) ||
      url !== origin + "/i/" + token
    ) {
      throw new Error("Invalid synthetic guest");
    }
    return { name, token };
  });
if (guests.length !== 250 || new Set(guests.map((g) => g.token)).size !== 250)
  throw new Error("Expected 250 unique synthetic invitations");

const files = open("/fixtures/assets.txt").trim().split(/\s+/);
function asset(prefix, ext) {
  const found = files.filter(
    (f) => f.startsWith(prefix + "-") && f.endsWith("." + ext)
  );
  if (found.length !== 1)
    throw new Error("Missing or ambiguous asset " + prefix);
  return origin + "/assets/" + found[0];
}
const shell = [
  asset("index", "js"),
  asset("index", "css"),
  asset("hero-main", "webp"),
  asset("hero-bg", "webp")
];
const game = [
  asset("PlayPage", "js"),
  asset("bootPhaserGame", "js"),
  asset("zone-1-floor", "webp"),
  asset("zone-1-props", "webp"),
  asset("zone-1-arch", "webp")
];
function verify(ok, name) {
  if (!check(ok, { [name]: Boolean })) fail(name);
}
function download(urls) {
  const responses = http.batch(
    urls.map((url) => ({
      method: "GET",
      url,
      params: {
        headers: { "Accept-Encoding": "gzip" },
        responseType: "none",
        tags: { name: "asset", kind: "static" },
        timeout: "10s"
      }
    }))
  );
  for (const r of responses)
    verify(
      r.status === 200 && r.headers["Cache-Control"]?.includes("immutable"),
      "asset loaded"
    );
}
function music(track) {
  const r = http.get(asset(track, "mp3"), {
    headers: { Range: "bytes=0-131071" },
    responseType: "none",
    tags: { name: "audio", kind: "static" },
    timeout: "10s"
  });
  verify(
    r.status === 206 &&
      r.headers["Content-Range"]?.startsWith("bytes 0-131071/"),
    "audio range"
  );
}
export default function () {
  const start = Date.now();
  const id = offset + exec.scenario.iterationInTest;
  const { name, token } = guests[id];
  function api(path = "", data) {
    const label = path || "invitation";
    const r = http.request(
      data ? "PUT" : "GET",
      origin + "/api/invites/" + token + path,
      data ? JSON.stringify(data) : null,
      {
        headers: { "Content-Type": "application/json" },
        tags: { name: label, kind: "api" },
        timeout: "5s"
      }
    );
    verify(r.status === 200, label);
    return r.json();
  }

  const page = http.get(origin + "/i/" + token, {
    tags: { name: "page", kind: "static" },
    timeout: "10s"
  });
  verify(page.status === 200 && page.body.includes('id="root"'), "page opened");
  download(shell);
  const guest = api();
  verify(guest.name === name && guest.rsvp === null, "fresh invitation");
  sleep(1 + Math.random() * 2);
  music("forever");
  if (id % 2 === 0) {
    download(game);
    music("met");
    const { characters } = api("/characters?limit=25");
    verify(
      characters.every((c) => c.name !== name),
      "other guests only"
    );
  }
  sleep(seconds * (0.25 + Math.random() * 0.35));
  download([asset("DetailsPage", "js")]);
  const attending = id % 5 !== 4;
  api("/rsvps/mine", { isAttending: attending });
  const message = id % 3 === 0 ? "Congratulations from " + name : null;
  if (message) api("/wishes/mine", { message });
  const avatar = id % 4 === 0;
  if (avatar) api("/characters/mine", { customisations: { hair: "bob" } });
  download([asset("ConfirmedPage", "js")]);
  verify(Array.isArray(api("/wishes?limit=3&offset=0").wishes), "wish feed");
  const saved = api();
  verify(
    saved.name === name &&
      saved.rsvp?.isAttending === attending &&
      (saved.wish?.message ?? null) === message &&
      (avatar
        ? saved.character?.customisations.hair === "bob"
        : saved.character === null),
    "saved guest details"
  );
  complete.add(1);
  sleep(Math.max(0, seconds - (Date.now() - start) / 1000));
}
