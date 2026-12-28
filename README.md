# BriefReady · Epidic

BriefReady turns a client message into an evidence-backed project brief. Review exact quotes, compare options, collect client replies and check later requests against an approved version.

HackTheFuture · BuildX · Round 2 | Nandini · Product Designer & Full-Stack Developer

![Review a client request](docs/review.png)

## Run locally

Use Python 3.11+ and Node.js 24 or newer. From the repository root, open two terminals. Use a Python virtual environment for the API and tests.

**Terminal 1 · FastAPI**

```sh
cd api
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8016 --no-access-log
```

**Terminal 2 · Next.js**

```sh
cd web
npm ci
npm run build
npm run start -- -H 127.0.0.1 -p 3019
```

Open http://127.0.0.1:3019 and choose **Try with an editable copy**. The local API health check is http://127.0.0.1:8016/health. The web server proxies requests to FastAPI. No cloud account, model key or deployment is needed.

## Demo walkthrough

1. Review the Luna Salon request and select “booking” to highlight the source.
2. Compare the form and live calendar in Scope Forks. Use the comparison in Questions.
3. Paste “Just a request form. We call them back.” Review and approve the proposed change.
4. Approve version 1 in Brief. Copy or download Markdown.
5. Open Changes and ask “Can customers see free slots and book instantly instead?” Inspect the conflict and linked tasks before deciding.

## Tests and evaluation

Run these commands from the repository root. The 20-case evaluation and API tests run independently of the servers. The browser suite needs both servers running. It defaults to installed Microsoft Edge. To use bundled Chromium instead, install it with Playwright and set BROWSER_CHANNEL to chromium.

```sh
python -m pytest -q api
python evaluation/run.py
python -m pip install playwright
python -m pytest -q e2e
```

The [20 labelled examples](evaluation/requests.json) are synthetic development cases. [Results](evaluation/results.json) count literal spans using case-insensitive exact matches and call the same TypeScript draft generator as the UI. The initial run missed five of 48 labelled spans and produced two unsupported tasks in 29 outputs. A shorter notification label and an extra newsletter task were corrected. On the same cases, the revised rules found 44 of 48 labelled spans and produced 28 of 33 expected tasks with zero unsupported tasks. None of the eight explicitly excluded phrases or two injected phrases appeared as tasks. This is a regression check, not an independent accuracy estimate.

Known misses include seating charts, ticket scanning, style guides and size calculators. Sentence-wide caution also leaves “app” unresolved in “Build an app without login.” Use manual selection to recover missed work.

## Architecture and privacy

The React and TypeScript client uses local storage, Zod validation and versioned JSON. FastAPI validates requests with Pydantic. The extraction, questions, forks, reply, changes and privacy endpoints process data in memory. NetworkX handles evidence tracing. The local rules are English-based and require human review.

Standard projects are readable in the current browser profile. Temporary projects disappear on refresh or close. Exports and clipboard data include original text. The local API receives unmasked messages. Masking is only for optional model review. Verify masks yourself. A hosted API would receive client data, so use synthetic requests for demonstrations.

The default adapter is local. The optional compatible adapter requires server-side BRIEFREADY_ADAPTER=compatible, BRIEFREADY_MODEL_URL (HTTPS chat completions endpoint), BRIEFREADY_MODEL and BRIEFREADY_MODEL_KEY. Never put keys in the web app. The model path requires per-review consent and a matching preview. It was tested with a simulated provider only. BRIEFREADY_API overrides the web proxy target at build time.

## Scope

Create a new project, paste a request and press Review request. Select findings to see their source. Edit labels and statuses with the pencil or highlight text and use Add selection. Missing items cannot be confirmed without evidence. Re-running review replaces previous edits. The read-only sample illustrates all five screens. Choose Try with an editable copy or create a project to work with real data. Changes compares later requests to the latest approved brief. Rules may miss unusual phrases, overflag negations, or fail to recognize dates. Verify findings before relying on them. Unicode highlighting does not imply multilingual understanding. Offsets in project files count Unicode code points. Frameworks and icons are listed in package.json and requirements.txt. Codex assisted with implementation, styling, sample data and testing.

## Questions and briefs

Review your findings before generating questions. Once questions or a draft brief are saved the review locks to protect source references. Copy questions takes up to five unanswered items in impact order. Select one question per reply. Check the proposal, then approve it or keep it pending. Uncertain answers may require clarification. The rule-based processor does not interpret arbitrary multi-part replies reliably.

Open Brief to edit a working draft. Changes to tasks are attributed to manual input. Approve a version to preserve a snapshot. The version picker controls which content gets copied or downloaded as Markdown. All versions remain in browser storage and project JSON. To move from an earlier local port, export your project there and import it here.

## Scope Forks

Choose Compare options after reviewing a request. Each open unclear finding can be compared using two suggested approaches. The local API verifies the phrase against the original and applies topic templates. Unknown topics compare including or excluding the work. Neither option is evidence. Choose one approach, ask about both, or suggest something else. Copy the question or transfer it to Questions. The sample creates a separate editable project for this step.

Enter the actual client response in Questions. Approving the proposed update resolves the fork. A bare option letter is ambiguous, so obtain a reply that describes the choice. Switching topics clears unsaved preview text. A question transferred to Questions is saved in your browser.

## Change review

Approve a brief before comparing a later request. A pending item is saved with Keep pending. Decisions made on the sample create an editable copy. The browser sends the request, latest approved brief and relevant sources to the local API. NetworkX traces exact source spans through decisions to tasks. English topic rules and word overlap propose likely matches. Tasks sharing the same span are linked. Budget and timing topics flag the entire delivery. Suggestions may overmatch or miss indirect dependencies. Correct the checkboxes before deciding.

Reject leaves the brief unchanged. Accept creates a review note in the working draft and flags matching tasks without changing their text. Check any exclusions, edit the scope manually, and review each flag before approving a new version. Unmatched requests never add deliverables automatically. History stays in project JSON. A pending request is rechecked against a newer approved version when reopened.

