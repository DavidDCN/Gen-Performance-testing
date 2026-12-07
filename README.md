# Fernwick Plants: a hands-on lab for Playwright, k6 and Artillery

A small plant-shop website (Node + Express) used to learn three testing tools, each on the kind of problem it is built for, and to wire them into a GitHub Actions pipeline.

| Tool | Question it answers | Bug it finds in this lab |
|---|---|---|
| **Playwright** | Does it work for one real user in a real browser? | Cart total ignores quantity |
| **k6** | Is one endpoint fast when many people use it? | A slow search endpoint that queues up under load |
| **Artillery** | Does a full user journey survive growing traffic? | Sessions that never expire and run out at 200 |

Each tool is blind to the others' bugs. Playwright passes the slow search (one user is fine), k6 never notices the session limit (it only searches), and Artillery would never see the wrong total (it does not render pages). That is why a pipeline uses all three.

---

## Contents

1. [Project layout](#1-project-layout)
2. [Install the basics](#2-install-the-basics)
3. [Run the site](#3-run-the-site)
4. [Playwright: test the browser](#4-playwright-test-the-browser)
5. [k6: test speed under load](#5-k6-test-speed-under-load)
6. [Artillery: test a whole journey](#6-artillery-test-a-whole-journey)
7. [GitHub Actions: run everything on every push](#7-github-actions-run-everything-on-every-push)
8. [Break it on purpose, then read the results](#8-break-it-on-purpose-then-read-the-results)
9. [Reading results: cheat sheet](#9-reading-results-cheat-sheet)
10. [FAQ](#10-faq)
11. [Setup complete checklist](#11-setup-complete-checklist)

---

## 1. Project layout

```
Gen Test/                          <- project root = git repo root
├─ .github/workflows/ci.yml        <- tells GitHub which commands to run
├─ public/index.html               <- the shop page (browser code)
├─ server.js                       <- the shop API (Express)
├─ tests/shop.spec.js              <- Playwright tests
├─ load/search.k6.js               <- k6 load test
├─ load/journey.artillery.yml      <- Artillery journey test
├─ playwright.config.js            <- Playwright settings
├─ package.json
└─ .gitignore
```

**Q: Why must `.github/workflows/ci.yml` sit at the repo root?**
**A:** GitHub only looks for workflows in `.github/workflows/` at the top of the repository. If the folder is buried inside another folder, the Actions tab shows "Get started" and nothing runs.

---

## 2. Install the basics

You need **Node.js 20 or newer**, **Git**, and a terminal. The commands below are for Windows PowerShell. On macOS or Linux, the same commands work in a normal terminal.

**Run this:**
```powershell
node -v
git --version
```

**Q: What should I see?**
**A:** A version number for each, such as `v20.x.x` and `git version 2.x`. If a command is "not recognized", install that program (nodejs.org, git-scm.com), then **close and reopen the terminal** and try again.

**Run this:**
```powershell
git clone <your-repo-url>
cd <your-repo-folder>
npm install
```

**Q: What does `npm install` do?**
**A:** It reads `package.json` and downloads the libraries the project needs (Express for the site, `@playwright/test` for testing) into a `node_modules` folder. That folder is large and is never committed to git (see `.gitignore`).

**Run this:**
```powershell
npx playwright install chromium
```

**Q: Why a second install?**
**A:** The Playwright library controls a browser, but the browser itself is a separate download (about 300 MB). This command fetches Chromium once and stores it on your machine.

**Q: PowerShell says `&&` is not a valid statement separator, or `unzip` is not recognized. What now?**
**A:** Older Windows PowerShell does not support `&&`, and it has no `unzip`. Put each command on its own line (or separate them with `;`). To extract a zip, use:
```powershell
Expand-Archive file.zip -DestinationPath .
```

---

## 3. Run the site

**Run this:**
```powershell
npm start
```

**Q: What should I see?**
**A:** `Fernwick running on http://localhost:3000`. Open that address in your browser. You can search for plants, add them to the cart, and place an order. Leave this terminal running.

**Q: Can I quickly check the server is alive?**
**A:** Yes. Open `http://localhost:3000/api/health` in the browser. It should show `{"ok":true}`. The pipeline uses the same address to know when the server is ready.

**Q: Port 3000 is already in use. How do I free it?**
**A:** An earlier server is still running. In PowerShell:
```powershell
netstat -ano | findstr :3000
taskkill /PID <the number at the end of the line> /F
```

---

## 4. Playwright: test the browser

**Why Playwright here:** the problem is about what a user sees and clicks (cart, totals, buttons). Only a real browser can check that. k6 and Artillery send requests but do not render pages.

The tests are in `tests/shop.spec.js`. One of them:

```js
test('adding the same plant twice doubles the total', async ({ page }) => {
  await page.getByTestId('add-1').click();
  await page.getByTestId('add-1').click(); // 2 x $24
  await expect(page.getByTestId('cart-list')).toContainText('Monstera x2');
  await expect(page.getByTestId('cart-total')).toHaveText('48');
});
```

**Run this** (no need to start the server first):
```powershell
npx playwright test
```

**Q: How does Playwright get a running site without me starting it?**
**A:** `playwright.config.js` has a `webServer` setting that runs `npm start` and waits for `/api/health` to answer before the tests begin.

**Q: What should I see in the healthy project?**
**A:** `5 passed`.

**Run these to work on one test at a time:**
```powershell
npx playwright test -g "twice"
npx playwright show-report
```

**Q: What do they do?**
**A:** `-g "twice"` runs only the tests whose name contains "twice". `show-report` opens the HTML report, with a screenshot and step-by-step trace for each failure.

**Q: What are `data-testid` attributes for?**
**A:** They are stable labels on page elements (for example `data-testid="cart-total"`) so tests do not break when the design or wording changes.

---

## 5. k6: test speed under load

**Why k6 here:** one user searching is fine, but ten or thirty at once is a different story. k6 simulates many users and gives a pass/fail based on numbers, such as "95% of requests must finish in under 300 ms".

### 5.1 Install k6

k6 is a separate program, not an npm library. Pick **one** option.

**Option A: installer (recommended).** Download the Windows `.msi` from the k6 releases page (`github.com/grafana/k6/releases`), run it, then **close and reopen the terminal** (and VS Code, if you use its terminal).

**Run this:**
```powershell
k6 version
```

**Q: What should I see?**
**A:** A line like `k6 v1.x.x`. If so, you are done with installation.

**Q: I tried `winget`, `choco` or `scoop` and PowerShell says the command is not recognized. What now?**
**A:** Those are package managers, and none of them is guaranteed to be installed on your machine. Do not fix the package manager; use Option A or Option B instead.

**Q: I ran the installer, but `k6 version` says "k6 is not recognized".**
**A:** The terminal reads the list of program folders (the `PATH`) only when it starts, so a terminal that was open during installation does not see the new program. Close every terminal window, including the one inside VS Code, and open a new one. If it still fails, check with `where.exe k6`. If nothing is found, use Option B.

**Option B: standalone file (always works).** From the same releases page, download the Windows `.zip`, extract `k6.exe`, and place it **in your project root** (next to `package.json`).

**Run this:**
```powershell
.\k6.exe version
```

**Q: Why the `.\` in front?**
**A:** PowerShell does not run programs from the current folder by default, as a safety measure. `.\` says "the one right here". With Option B, always write `.\k6.exe` instead of `k6`.

**Run this so you do not commit the 70 MB program to git:**
```powershell
Add-Content .gitignore "k6.exe"
```

### 5.2 The test file

`load/search.k6.js`:
```js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 30 },  // ramp up to 30 users
    { duration: '20s', target: 30 }, // hold
    { duration: '5s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // under 1% errors
    http_req_duration: ['p(95)<300'],  // 95% of requests under 300 ms
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const res = http.get(`${BASE}/api/search?q=plant`);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(0.5);
}
```

**Q: What do `stages`, `thresholds`, and `sleep` mean?**
**A:** `stages` is the traffic plan (how many users, for how long). `thresholds` are the pass/fail rules; if one is broken, k6 exits with an error and the pipeline turns red. `sleep` is the pause a real person takes between actions. A shorter pause means busier users.

**Q: Why does the test need a high enough load to be useful?**
**A:** A load test is only as good as the load it generates. Our first version (10 users, 1 s pause) passed even with a slow endpoint; 30 users with a 0.5 s pause exposed it.

### 5.3 Run it

k6 does not start the site, so you need **two terminals**.

**Terminal 1:**
```powershell
npm start
```
**Terminal 2:**
```powershell
k6 run load/search.k6.js
```
(or `.\k6.exe run load/search.k6.js` with Option B)

**Q: What does the summary mean?**
**A:** See [section 9](#9-reading-results-cheat-sheet). The key lines are `http_req_duration` (look at `p(95)`), `http_req_failed`, and the ✓ or ✗ next to each threshold.

---

## 6. Artillery: test a whole journey

**Why Artillery here:** real customers do a sequence: get a session, browse, check out. Artillery describes that sequence in YAML, carries values between steps (the session token), and adds new users at a steady rate, like real traffic arriving.

`load/journey.artillery.yml`:
```yaml
config:
  target: "{{ $processEnvironment.BASE_URL }}"
  phases:
    - name: Warm up
      duration: 10
      arrivalRate: 5
    - name: Ramp up
      duration: 20
      arrivalRate: 5
      rampTo: 25
    - name: Sustained
      duration: 15
      arrivalRate: 25
  ensure:
    thresholds:
      - http.response_time.p95: 500
    conditions:
      - expression: "vusers.failed == 0"
        strict: true

scenarios:
  - name: Browse and buy
    flow:
      - post:
          url: "/api/session"
          capture:
            - json: "$.token"
              as: token
      - get:
          url: "/api/products"
      - think: 1
      - post:
          url: "/api/checkout"
          json:
            token: "{{ token }}"
            items:
              - id: 1
                qty: 2
```

**Q: What do the sections mean?**
**A:**
- `phases` is the traffic plan: new users **per second**, not a fixed crowd.
- `scenarios` / `flow` is one user's journey, top to bottom.
- `capture` saves the `token` from the first response so the checkout can use it as `{{ token }}`.
- `think` is a pause, like a person reading.
- `ensure` is the pass/fail gate, like k6 thresholds.

**Q: Why check `vusers.failed == 0` and not only response time?**
**A:** A failing server often fails *fast*. In this lab the failures took about 2 ms, so a response-time rule alone would have stayed green while hundreds of users were turned away.

**Run this** (site running in another terminal):
```powershell
$env:BASE_URL = "http://localhost:3000"
npx artillery@2 run load/journey.artillery.yml
```

**Q: What does `$env:BASE_URL = ...` do?**
**A:** It sets an environment variable for this terminal session, which the YAML file reads through `$processEnvironment.BASE_URL`. On macOS or Linux, write `BASE_URL=http://localhost:3000 npx artillery@2 run load/journey.artillery.yml`.

**Q: The first run is slow. Is something wrong?**
**A:** No. `npx` downloads Artillery the first time. Later runs are faster.

---

## 7. GitHub Actions: run everything on every push

`.github/workflows/ci.yml` runs three jobs in parallel on fresh Linux machines.

```yaml
name: CI                      # label shown in the Actions tab

on:                           # WHEN to run
  push:
    branches: [main]
  pull_request:

jobs:                         # WHAT to run
  e2e:                        # job name (your choice)
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4          # download the code
      - uses: actions/setup-node@v4        # install Node
        with:
          node-version: 20
          cache: npm
      - name: Install dependencies
        run: npm install
      - name: Install Playwright browser
        run: npx playwright install --with-deps chromium
      - name: Run Playwright tests
        run: npx playwright test
      - name: Upload Playwright report
        if: always()                       # upload even if tests failed
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 7
```

The `load` job installs k6 with `grafana/setup-k6-action@v1`, starts the site in the background, waits for `/api/health`, and runs `k6 run load/search.k6.js`. The `journey` job starts the site the same way and runs `npx --yes artillery@2 run load/journey.artillery.yml`. See the file in `.github/workflows/` for the exact steps.

**Q: How does each job know which tool to use?**
**A:** It does not. A job is only a list of commands on an empty machine. The tool runs because the command is written in a step.

**Q: Do the tools read `ci.yml`?**
**A:** No. `ci.yml` only types the same commands you would type yourself. Each tool reads its own file: `playwright.config.js` and `tests/`, `load/search.k6.js`, or `load/journey.artillery.yml`.

**Q: Does every push trigger it?**
**A:** Every push to `main` and every pull request, because that is what the `on:` section says. A change to `ci.yml` itself is also a push, so it triggers a run too.

**Q: How do I skip a run?**
**A:** Add `[skip ci]` to the commit message, for example `git commit -m "fix typo [skip ci]"`. Use it for documentation edits only. To ignore certain files for good, add a filter under `push:`:
```yaml
    paths-ignore: ['**.md', 'docs/**']
```

**Q: Where is the downloadable zip on the run page?**
**A:** That is the `playwright-report` artifact from the last step of the `e2e` job. `npx playwright test` creates the `playwright-report/` folder; the upload step packages it. If a job has no upload step, it leaves no download.

**Q: Can I run only one job again?**
**A:** Yes. Open the run in the Actions tab, choose **Re-run jobs**, and pick the job.

**Q: What does the annotation "Node.js 20 is deprecated" mean?**
**A:** It is a warning about the runtime used by some GitHub actions, not a failure. The run still passes. You can update the action versions in `ci.yml` later.

**Q: Why is the GitHub machine not a real capacity test?**
**A:** It is small and shared. Treat its numbers as an alarm ("did this commit make us slower?"), not as the real limit of your system. For real capacity you would test a staging server that looks like production.

---

## 8. Break it on purpose, then read the results

The code in this repo is the **fixed** version. To practice, put the three bugs back, one at a time, push, and watch the matching job turn red.

### Bug 1: wrong cart total (Playwright finds it)

In `public/index.html`, function `renderCart`, change the total line to ignore quantity:
```js
$('total').textContent = cart.reduce((sum, c) => sum + c.price, 0);
```
**Expected:** Playwright shows `4 passed, 1 failed`:
```
Expected: "48"
Received: "24"
```
**How to read it:**
- The line before it (`toContainText('Monstera x2')`) passed, so the cart list knows the quantity.
- Only the total is wrong, so the bug is in the code that sets `cart-total`.
- The checkout test passed because the server calculates the charge correctly. The mistake is only in the browser code.

**Fix:** use `sum + c.price * c.qty`.

### Bug 2: slow search (k6 finds it)

In `server.js`, at the top of the `/api/search` route, add:
```js
const stopAt = Date.now() + 120; // ranking step
while (Date.now() < stopAt) {}
```
**Expected k6 result:** `http_req_duration` p(95) in the seconds, a ✗ next to the threshold, `http_req_failed` still 0%, and roughly 8 requests per second.

**How to read it:**
- **`min=120ms`**: even one lonely request takes 120 ms, so the endpoint itself is slow.
- **0% failed**: nothing errors; it is slow, not broken. (This is also why Playwright passed.)
- **About 8 req/s no matter how many users**: the server can only finish about 1000 / 120 requests per second. Everything else waits in line, so the average wait grows to seconds.
- The code blocks the whole server while it works, so every other request queues behind it.

**Fix:** remove the busy-wait. In a real project this would be heavy work, solved with caching, an index, or moving the work off the main thread, and k6 is how you prove the change helped.

### Bug 3: sessions run out (Artillery finds it)

In `server.js`, use a small cap with no cleanup:
```js
const MAX_SESSIONS = 200;
```
**Expected Artillery result (numbers vary slightly):**
```
vusers.created:  725
vusers.completed: 200
vusers.failed:   525
http.codes.503:  525
errors.Failed capture or match: 525
```
**How to read it:**
- **The 503s are on the first request**, `POST /api/session`. The server refused new users, so there was no token to capture, and each journey stopped.
- **Exactly 200 users finished.** Failures started only after a certain number of users, then reached 100%.
- **Response time was only ~2 ms.** The server failed fast, which is why the check is `vusers.failed == 0` and not only response time.
- One developer clicking around never reaches 200 sessions, and neither does a browser test. Only a ramping traffic test finds this.

**Fix:** let old sessions expire and raise the cap:
```js
const MAX_SESSIONS = 10000;
const SESSION_TTL_MS = 15 * 60 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [token, s] of sessions) {
    if (now - s.createdAt > SESSION_TTL_MS) sessions.delete(token);
  }
}, 60 * 1000).unref();
```

**Q: Do the tools tell me which line to change?**
**A:** No. They prove *that* something is broken and *where it hurts*. Finding the line is debugging: read what failed, when it started, and which numbers look suspicious, then search the code for that route or element. Clear error messages (such as `session store full`) save a lot of time.

---

## 9. Reading results: cheat sheet

### Playwright
| You see | It means |
|---|---|
| `✓` / `✘` per test | passed / failed |
| `Expected` vs `Received` | what the test wanted vs what the page showed |
| `retry #1` | CI runs a failing test once more; a real bug fails both times, a flaky test passes the second time |
| `trace.zip` | a recording of the failed test; open with `npx playwright show-trace <path>` |

### k6
| You see | It means |
|---|---|
| `http_req_duration` `avg` / `max` | average and slowest request time |
| `p(95)` | 95% of requests were faster than this; the number to watch, because averages hide pain |
| `http_req_failed` | share of requests that errored |
| `http_reqs` (`N/s`) | total requests and throughput per second |
| `✓` / `✗` next to a threshold | pass / fail; one ✗ makes the step red |
| `vus` / `vus_max` | current / peak simulated users (`vus` at the end is low because of the ramp-down) |

### Artillery
| You see | It means |
|---|---|
| `vusers.created` / `completed` / `failed` | journeys started / finished / broken |
| `http.codes.200`, `http.codes.503` | responses by status code; 5xx means the server failed |
| `errors.Failed capture or match` | a step did not return what the next step needed |
| `http.response_time` p95 | same idea as k6 |
| `ensure` result | the pass/fail gate |

### Which tool when
| Question | Tool | Why not the others |
|---|---|---|
| Does it work for one user in a real browser? | Playwright | k6 and Artillery do not render pages |
| Is this one endpoint fast under many users? | k6 | Playwright cannot generate crowds |
| Does a full journey survive growing traffic? | Artillery | a single-endpoint test never creates thousands of sessions |

---

## 10. FAQ

**Q: Do the three tools run at the same time?**
**A:** On your machine, only when you run them, one command each. On GitHub, the three jobs start together and finish at different times, each with its own log. They are independent programs that know nothing about each other.

**Q: Is `.k6.js` or `.artillery.yml` a special extension?**
**A:** No. That is only a naming habit. k6 needs a JavaScript file with the right contents, and Artillery needs a YAML file with the right contents.

**Q: Why do k6 and Artillery need the site running first, but Playwright does not?**
**A:** Playwright's config contains a `webServer` setting that starts the site for it. For k6 and Artillery you start it yourself (locally) or in a step of the job (in CI).

**Q: Can I make k6 or Artillery leave a downloadable report like Playwright does?**
**A:** Yes. Export a file and add an upload step. For k6, run `k6 run --summary-export=k6-summary.json load/search.k6.js`, then upload `k6-summary.json` with `actions/upload-artifact@v4` using `if: always()`. For Artillery, add `--output artillery-report.json` to the run command and upload that file the same way.

**Q: A job went green, but I expected red. What should I check?**
**A:** First check that the pass/fail rule exists and measures the right thing. For example, a response-time rule alone stays green when a server fails fast. Then check that the load is high enough to expose the problem.

**Q: A test fails on GitHub but passes on my computer. Why?**
**A:** CI runs on a smaller shared machine with a fresh install. Timing-sensitive tests, missing dependencies, and files that were never committed are the usual causes. Download the report or trace from the run and compare.

---

## 11. Setup complete checklist

Tick each line. When all are done, the lab is ready.

- [ ] `node -v` shows version 20 or newer
- [ ] `npm install` finished without errors
- [ ] `npx playwright install chromium` finished
- [ ] `npm start` shows `Fernwick running on http://localhost:3000`
- [ ] `npx playwright test` shows `5 passed`
- [ ] `k6 version` (or `.\k6.exe version`) prints a version
- [ ] `k6 run load/search.k6.js` finishes with ✓ on every threshold
- [ ] `npx artillery@2 run load/journey.artillery.yml` finishes with `vusers.failed: 0`
- [ ] `.github/workflows/ci.yml` is at the repo root and the **Actions** tab shows a run
- [ ] All three jobs (`e2e`, `load`, `journey`) are green on GitHub
- [ ] You have reintroduced each bug once and seen its tool turn red

**Next ideas:** add a Playwright test that checks the order message shows the right charge, run the load jobs only on a nightly schedule, and upload k6 and Artillery reports as downloadable artifacts.<img width="201" height="182" alt="image" src="https://github.com/user-attachments/assets/b6c88042-ca7b-4de5-b94e-2ad9f721b59c" />
