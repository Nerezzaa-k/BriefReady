# BriefReady · Epidic

BriefReady turns a client message into an evidence-backed project brief. Review exact quotes, compare options, collect client replies and check later requests against an approved version.

HackTheFuture · BuildX · Round 2 | Nandini · Product Designer & Full-Stack Developer

**[Open BriefReady](https://epidic-briefready.onrender.com/) · [Guided demo](https://epidic-briefready.onrender.com/demo) · [Evaluation dashboard](https://epidic-briefready.onrender.com/benchmark)**

[Round 2 PDF](docs/Epidic-BriefReady-Round2.pdf) · [42-second walkthrough](https://github.com/Nerezzaa-k/BriefReady/raw/refs/heads/main/docs/BriefReady-demo.mp4) · [Download the judge kit](https://github.com/Nerezzaa-k/BriefReady/raw/refs/heads/main/docs/BriefReady-kit.zip)

## Try the project

In the guided demo, review the message and choose the callback form. Apply the reply and check which work is excluded. Change the reply before approval to compare live scheduling. Approve the sample brief and export the PDF.

The free server may take about a minute to wake up. Use fictional text. Review sends messages to the hosted API. Save a JSON copy of important work before the temporary database expires.

![Review a client request](docs/review.png)

## Validation

The API suite passed 151 tests. Run `python -m pytest api -q` with the backend dependencies installed. Run `python evaluation/live_check.py` to send eight fictional messages to the public API. The check now tests for unwanted findings as well as required ones. Fourteen retail regression cases cover phrases such as “a website for a bike shop” and “an online store for our bike shop”. The former requests a website and the latter requests a storefront. Check findings manually before pricing work.

**Feedback pending.** [Download the field test](https://github.com/Nerezzaa-k/BriefReady/raw/refs/heads/main/docs/field-test.html) and open the saved HTML file in a browser. Participants can download responses locally and decide whether to share them privately. Keep responses outside this public repository.

For Round 3, test 12 mixed PDFs, add 20 Hindi and Hinglish replies with tentative dates, and observe five freelancers including a keyboard-only session. With consent, record independent completions, requests for help and blockers by task. Count skipped tasks separately. Check whether participants distinguish callback requests from instant scheduling and identify the single website deliverable. Fix the most frequent blocker and retest it.

## Local fallback

1. Extract the kit in a writable folder. Use Python 3.11–3.13 with pip and internet for the first launch. The frontend is prebuilt.
2. Double-click **Start BriefReady.cmd** on Windows or run `python launch.py`. On Linux use `python3 launch.py` with venv and DejaVu installed. Setup creates a virtual environment and checks the optional MiniLM download. If the model is unavailable, rules still work.
3. Keep the terminal open. Visit [BriefReady](http://127.0.0.1:8050/) or [the guided demo](http://127.0.0.1:8050/demo). Stop with Ctrl+C. Use fictional data. This local build only serves the current computer, including client links.

From a source checkout, use `python launch.py --build` with Node.js 24+ to regenerate the single-server build, then `python package_kit.py` to recreate the ZIP. Development with separate servers is described below.

Nandini covers product design, frontend, backend integration, evaluation and documentation. Development assistance is listed below.

## Deploy the frontend and API together

[Deploy to Render](https://render.com/deploy?repo=https://github.com/Nerezzaa-k/BriefReady) uses the root Blueprint for a free Docker web service and free PostgreSQL database in Singapore. Confirm both plans show Free. The web service serves the static Next.js export and FastAPI under one origin. The database accepts internal connections only. The browser stores projects by default. Explicit backups and portal responses use PostgreSQL. Use fictitious client data.

The free database expires after 30 days. Export important project JSON before expiry. A sleeping service can take about a minute to open. See [Render limits](https://render.com/docs/free). Check the homepage, `/demo`, `/benchmark`, `/api/health`, backup restore and a client link in a separate browser after deployment.

The image copies only the website from the prebuilt judge kit. Rebuild with `python launch.py --build` and regenerate `python package_kit.py` after changing the UI, then commit the updated kit. Automatic deployment is off. For another PostgreSQL host install `psycopg[binary]>=3.2,<4` and supply the private connection string as BRIEFREADY_DATABASE_URL. Never commit credentials.

## Run locally with two servers

Use Python 3.11+ and Node.js 24 or newer. From the repository root, open two terminals. Use a Python virtual environment for the API and tests.

**Terminal 1 · FastAPI**

```sh
cd api
python -m pip install -r requirements.txt
python setup_semantic.py
python -m uvicorn main:app --host 127.0.0.1 --port 8016 --no-access-log
```

**Terminal 2 · Next.js**

```sh
cd web
npm ci
npm run build
npm run start -- -H 127.0.0.1 -p 3019
```

Open http://127.0.0.1:3019 and choose **Start a brief** to paste a request or **Try an example** to explore website, mobile app and branding scenarios. The interactive preview illustrates selected findings. **Review this example** opens the editable text, then **Review request** runs the actual analysis. To add more messages, choose **Continue with multiple messages**. Projects are stored per browser and port.

Open http://127.0.0.1:3019/#workspace to return directly to the workspace. Choose the BriefReady logo to visit the homepage. The local API health check is http://127.0.0.1:8016/health. The web server proxies requests to FastAPI. No cloud account, model key or deployment is needed.

## Demo walkthrough

1. Choose **Open workspace** or **Resume workspace**, select Luna Salon, then select “booking” to highlight the source.
2. Compare the form and live calendar in Scope Forks. Use the comparison in Questions.
3. Paste “Just a request form. We call them back.” Review and approve the proposed change.
4. Approve version 1 in Brief. Download a PDF or Markdown file.
5. Open Changes and ask “Can customers see free slots and book instantly instead?” Inspect the conflict and linked tasks before deciding.

## Brief readiness

Open Review and select any of the eight dimensions to filter findings, see why the decision matters and check the original wording. Clear filter returns to the full list. The percentage rounds the number of confirmed dimensions divided by eight. An unresolved item keeps its dimension open even when another item is confirmed. Exclusions alone earn no credit. Content ownership can inform both content and responsibilities. The fixed categories may need interpretation for non-web projects.

Scope, features, timeline, budget and acceptance are flagged as blockers for a firm quote. These warnings do not prevent manual approval. The score follows findings and approved question replies, independently of later task edits. REQ numbers identify findings within the current review and can change after removal or re-analysis.

Run `node --experimental-strip-types evaluation/readiness.mjs` for scoring checks and `python -m pytest e2e/test_readiness.py` against the running local build on port 8050.

## Quote a change

In Changes, check the impact of a request against an approved version, then choose Create quote. The Luna Salon example has editable sample figures. Other projects start with the estimate currency, rate, buffer and any extra hours for this request. Enter an original fee only if you know the agreed amount. The project budget is not used as the original fee.

The additional fee uses extra hours times the hourly rate, plus the buffer, rounded once to hundredths. Schedule impact uses the same buffered hours divided by available hours per day, rounded up. A date projection starts on the next working day, skips weekends and ignores holidays. Check the result before sharing. Copy or download the client proposal without internal rates or estimates. Saving keeps the request pending and preserves a proposal snapshot. Earlier quotes remain in request history when revised. No email is sent.

Run node --experimental-strip-types evaluation/quotes.mjs for calculations, and python -m pytest e2e/test_quotes.py with WEB_URL set to the preview for the end-to-end workflow.

## Compare approved scope

Open Timeline and choose Compare versions under Approved scope. With two or more approvals you can select any earlier and later pair, filter by change type and expand task sources. Download all changes exports a text summary for the full pair even if the visible list is filtered. Draft edits stay outside the comparison.

Tasks are matched by saved ID. Other sections use exact entries and preserve duplicates, so rewriting a line shows one removal and one addition. The Luna Salon sample offers a labelled fictional second version for preview only. It never enters the project history.

Run `node --experimental-strip-types evaluation/versions.mjs` for matching checks and `python -m pytest e2e/test_compare.py` with WEB_URL pointing at the preview for browser checks.

## Hindi and Hinglish review (beta)

Choose Start a brief, then Hindi or Hinglish to try a sample. Typed or pasted messages use the same workflow. The app detects common language cues, preserves exact source positions and generates new client questions in the detected language. Existing questions keep their saved wording. Labels and navigation remain in English.

Phrase rules cover common web requests, Indian budgets, Devanagari numerals, dates, exclusions and asset ownership. English MiniLM is not a general Hindi translator. Check unfamiliar spellings, negation and mixed-language messages before approving tasks. OCR still reads English images only. For Hindi PDF output, install the API requirements including HarfBuzz and use Nirmala on Windows or Noto Sans Devanagari on Linux. Without a suitable installed font, the PDF may show missing Hindi glyphs.

Run `python -m pytest api/test_bilingual.py` and `python -m pytest e2e/test_bilingual.py` against the local preview with WEB_URL configured.

## Import a client document

In Start a brief or the workspace message editor, select **Import document**. Choose a file or drag it into the dialog. Check the extracted text, correct any reading-order errors, then choose **Use text**. If the message already has content, the default is to append. Replace is available explicitly. Review request sends the resulting text through the usual review API. The browser does not upload the original file. Saved projects include the accepted text under the normal workspace storage settings.

Supported sources include PNG and JPEG screenshots, PDF files up to 35 pages, main DOCX body text and UTF-8 TXT. Files can be up to 5 MB. The preview accepts up to 100,000 characters and the review accepts 12,000 characters across messages. Password-protected PDFs are unsupported. Check tables, headers and page breaks against the original. Source matches refer to the accepted message, including any edits.

### Reading screenshots and scans

The importer runs English OCR in a browser worker for PNG and JPEG files and PDF pages without selectable text. Pages with native text keep it, so text inside images on the same page may be missed. Always check prices, names, dates and any unreadable pages before accepting the text. The image preview shows the first recognised scan. Closing or cancelling discards the preview. The review service receives the accepted message only when you request analysis.

Run npm scripts for development and production builds. The predev and prebuild hooks copy the installed Tesseract.js worker, WebAssembly engine and English language data into the ignored public/ocr folder. These assets are served from the app itself. No third-party recognition service is needed. Use `python -m pytest e2e/test_scans.py e2e/test_documents.py` with WEB_URL set to your preview.

## Guided walkthrough

Choose **Walk through a project** on the homepage or open `/demo`. The Northside Clinic example uses the review, questions and reply APIs. Choose between a callback form and live scheduling, check the resulting scope, then approve the sample to try the PDF export. Restart or refresh to clear the demo. Sample replies are scripted and no client receives a message. The walkthrough keeps its own state in memory and never writes to the project list.

To test both paths, set WEB_URL to the local frontend URL and run `python -m pytest e2e/test_demo.py`.

## Evaluation dashboard

Open **Evaluation** from the homepage or visit `/benchmark`. The dashboard scores both saved runs with the same TypeScript draft generator used in the workspace. The original 20 synthetic briefs and 12 additional challenge briefs are development examples. Neither set establishes accuracy on unseen messages.

Run all 32 cases sends only the fixed examples to the review API, with external sharing disabled. A successful run replaces the semantic results for this browser view. If the model is offline or an API call fails, the last complete comparison stays visible. Filters apply to the counts, case list and JSON download. The rules baseline is fixed until you regenerate the snapshot.

After installing the API dependencies and MiniLM, run `python evaluation/benchmark.py` from the repository root before rebuilding the web app to refresh both saved outputs. Edit labels in `evaluation/requests.json` or `evaluation/challenge.json`. The script reads no customer data. To check the interface, set WEB_URL to the running frontend and run `python -m pytest e2e/test_benchmark.py`.

## Tests and evaluation

Run these commands from the repository root. The 20-case evaluation and API tests run independently of the servers. The browser suite needs both servers running. It defaults to installed Microsoft Edge. To use bundled Chromium instead, install it with Playwright and set BROWSER_CHANNEL to chromium.

```sh
python -m pytest -q api
python evaluation/run.py
python -m pip install playwright
python -m pytest -q e2e
```

The [20 labelled examples](evaluation/requests.json) are synthetic development cases. [Results](evaluation/results.json) count literal spans using case-insensitive exact matches and call the same TypeScript draft generator as the UI. The previous engine found 44 of 48 labelled spans and produced 28 of 33 expected tasks. After tuning on these cases the engine found 48 of 48 spans and produced 33 of 33 tasks with zero unsupported tasks. None of the eight explicitly excluded phrases or two injected phrases appeared as tasks. These numbers measure regression coverage on known examples. They do not measure general accuracy or the quality of every question.

## Scope agreement timeline

Choose Timeline or visit http://127.0.0.1:3019/#timeline. Search the reviewed client messages, approved replies, version contents and change records. Expand a card for the related question, quotes or affected tasks. Open a pending change to review it against the latest version. The approved scope panel compares the selected version with its predecessor and exports the selected snapshot as PDF.

Dates come from the workspace clock at review, reply approval, version approval and change decisions. A thread shares one review time. Older records without timestamps are labelled and grouped in workflow order. Approvals are recorded by the freelancer. They do not authenticate client identity or constitute an electronic signature. The timeline uses project data and travels with JSON exports and database backups. Reviewing replacement text before locking a brief replaces the source messages and findings. Temporary projects still disappear on refresh or close.

## Scope risk radar and cost simulator

Open Estimate after reviewing a request, or visit http://127.0.0.1:3019/#estimate. Luna Salon has illustrative inputs. A new project starts with blank rates and hours. Estimate settings follow normal project storage, including JSON exports and explicit backups. They are kept out of the client portal and the project brief. Copy estimate creates a separate text summary.

Each radar axis shows the highest priority among open items for that topic. A fully priced scenario over budget raises the budget axis to high. Unresolved deliverables, features, conflicts, timing, budgets and pending changes are high priority. Ownership and approval usually start at medium. Style questions start at low. Clear means no flagged issue in that category. These rules do not measure probability or guarantee completeness.

Run `node --experimental-strip-types evaluation/pricing.mjs` for the sample calculation, rounding, rejected changes and renamed task checks.

Enter your hourly rate, optional budget and base task hours. Select individual risks to model extra hours without changing the scope. Both prices include the same percentage contingency. The difference between the two rounded totals is the extra cost. Currency labels do not convert amounts. No exchange rates, taxes or third-party expenses are applied.

Approved replies and dismissed changes drop out of the active risk list. New or renamed tasks need fresh estimates. Re-running extraction clears task and risk hours. Estimates reflect the latest working scope, not a historical record of prior quotes.

## Client questions and storage

In a standard project, go to Questions and choose Share questions. Select up to 30 prompts. The link gives anyone who has it access to the selected wording and project name. No messages are sent automatically. One session per project stays active for seven days. To test on localhost, open the link in a second browser profile on the same computer. Each answer can be submitted once. Other visitors can see completion status but cannot read submitted answers.

Choose Check replies, Use reply, Review reply and Approve reply to update the draft. If you edited the question after creating the link, check its previous wording before manually copying the answer. Revoking removes the shared session, including any unreviewed replies. Revoke before deleting a local project. Expired links stop working at the deadline and the database cleans up expired rows on the next storage request.

The database icon in the header opens manual backups. Saving writes the complete project (up to 2 MB) to PostgreSQL on Render or SQLite locally and replaces the previous backup. Restoring creates a separate project with its version history. It does not transfer a live client link. Temporary projects cannot be backed up or shared through the portal. Browser storage contains access keys. Clearing it loses access to backups and link controls. JSON exports do not include these keys.

SQLite defaults to api/workspace.sqlite3. Set BRIEFREADY_DB to an absolute path on persistent storage to change it. The database contains plaintext client data. This local build has no account recovery, encrypted database or cross-device sync. Use sample data for demonstrations. Do not expose the local servers publicly.

## Delivery checklist

In Brief, approve a version to start tracking its deliverables and functional requirements. The Luna Salon sample is interactive and resets when you leave Brief. Open a task to inspect its source, assign an owner, link prerequisites or record a completion note. A tick marks work complete. The percentage counts completed tasks equally.

Blocked tasks stay pending until their prerequisites are complete. A circular dependency cannot be selected. Reopening a prerequisite asks before resetting dependent work. Approving a new version retains unchanged tasks, reopens edited tasks and keeps previous versions read-only. When editing a draft, the checklist tracks the latest approved scope until the next approval.

Owners and completion notes are internal. They are saved with browser projects, JSON exports and database backups, and excluded from client PDF and Markdown exports. Review the JSON before sharing. Run `node --experimental-strip-types evaluation/delivery.mjs` for dependency checks and `python -m pytest e2e/test_delivery.py` against the local app on port 8050.

## Structured briefs

Choose Brief after reviewing a request. The editor separates project context, scope, delivery terms and client acceptance. Enter one observable check per acceptance criterion. Record who signs off and when under Definition of done. Missing information stays marked To be confirmed. Manual entries do not close unanswered client questions or change the readiness score.

New drafts route confirmed features, dates, platform, budget and approval wording into dedicated sections. Older drafts keep existing entries in their original sections. Approving saves a snapshot. Choose Edit draft to make a new version, then compare saved versions in Timeline. Run `python -m pytest e2e/test_sections.py` against the local server on port 8050.

## PDF export

Choose a draft or saved version in Brief, then Export PDF. The API generates the selected document in memory with ReportLab. Task source quotes are optional. Approved replies and other brief fields may contain client data even when task quotes are off. Check before sharing. PDF fonts use Segoe UI and Georgia on Windows, or DejaVu Sans and Serif under /usr/share/fonts/truetype/dejavu on Linux. Check font coverage before exporting non-Latin text.

## Reviewing a conversation

In a new project, paste the first client message, choose **Add message** and enter each follow-up in order. Choose **Review conversation**. The API accepts up to 20 messages and 12,000 characters including separators. Conversation review never sends the thread to an external provider.

Select a finding to see the matching message. For an item with history, select an earlier quote to inspect its context. Repeated requests are grouped across messages. Explicit corrections can update an earlier item. Conflicts and deferred work stay out of the active checklist pending review. Source numbers are preserved in exported projects and task references. Matching uses English keywords and exact phrases, so inspect paraphrases, separate milestones and multiple budgets manually. Use Changes for new requests after approval.

## Reviewing exclusions

Explicit exclusions go to **Out of scope** in a new draft. Select an excluded item to check its source or edit its status before opening Questions. Conflicting instructions stay unclear for human review. The engine checks for stated budgets, platform preferences, named pages, available assets and approval criteria. It can flag unfamiliar requests for review. Optional external suggestions require verification. If the provider fails, the local review remains available. Existing projects keep their saved findings until you run a new review.

Review unusual deliverables and negations manually. Use Add selection for overlooked work.

## Architecture and privacy

The React and TypeScript client uses local storage, Zod validation and versioned JSON. FastAPI validates requests with Pydantic. The extraction, questions, forks, reply, changes and privacy endpoints process data in memory. NetworkX handles evidence tracing. Review uses English rules plus a local sentence encoder. Run setup_semantic.py from api once before starting the server. It downloads the quantized ONNX model and tokenizer from [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) and verifies both file hashes. Keep api/.deps/minilm available on the API host. No model key is required.

MiniLM compares each sentence with example intents. Explicit action wording and a similarity threshold are required before new user actions can be confirmed. A similarity score is not a probability. Other suggestions require manual review. Quantities, exclusions and milestone labels use rules. Source spans verify wording, not the interpretation. The review displays Rules only if inference is unavailable or the input exceeds 200 sentences. The optional masked provider remains separate and requires consent. Run python -m pytest test_semantic.py from api after installation to exercise inference and fallback.

Standard projects are readable in the current browser profile. Temporary projects disappear on refresh or close. Exports and clipboard data include original text. The configured API receives unmasked messages. Masking is only for optional model review. Verify masks yourself. The public demo processes requests on Render, so use synthetic requests for demonstrations.

The default adapter is local. The optional compatible adapter requires server-side BRIEFREADY_ADAPTER=compatible, BRIEFREADY_MODEL_URL (HTTPS chat completions endpoint), BRIEFREADY_MODEL and BRIEFREADY_MODEL_KEY. Never put keys in the web app. The model path requires per-review consent and a matching preview. It was tested with a simulated provider only. BRIEFREADY_API overrides the web proxy target at build time.

## Scope

Create a new project, paste a request and press Review request. Select findings to see their source. Edit labels and statuses with the pencil or highlight text and use Add selection. Missing items cannot be confirmed without evidence. Re-running review replaces previous edits. The read-only sample illustrates the workspace. Choose Try with an editable copy or create a project to work with real data. Changes compares later requests to the latest approved brief. Rules may miss unusual phrases, overflag negations, or fail to recognize dates. Verify findings before relying on them. Unicode highlighting does not imply multilingual understanding. Offsets in project files count Unicode code points. Frameworks and icons are listed in package.json and requirements.txt. Codex assisted with implementation, styling, sample data and testing.

## Client response dashboard

Open Questions and select a count to inspect matching questions. On portal counts items on an active link. Answered counts distinct questions with an approved answer, a nonempty draft, a portal reply or a matched answer in the current session. These totals overlap. The progress bar groups approved, awaiting review, clarification and unanswered questions.

Choose Review to inspect an answer. Rejected and flagged single replies stay open and can return to review. These decisions do not send messages. Approval updates the working draft. Combined answers remain temporary until approved. Portal data refreshes every 20 seconds while the Questions screen is visible. Check replies refreshes immediately. Revoking the link removes server copies, while saved local drafts and approvals remain.

Run `node --experimental-strip-types evaluation/responses.mjs` and `python -m pytest e2e/test_responses.py` against the local service on port 8050.

## Client messages

Under Questions, choose Email or WhatsApp, select Friendly, Formal or Concise and edit the preview before copying. Follow-up includes only questions still open. The message includes the project name, so check for private information. Editing the question list or approving an answer regenerates the preview while retaining the format and tone. Copy beside a question copies just its wording. No message is sent by BriefReady.

Choose Multiple answers to paste one reply, then Match answers. Separate answers with new lines or use numbered responses. The app suggests matches by number or topic against the current open questions. Check the pairing, especially if questions were reordered or previously answered. Leave unrelated text unmatched. When answers conflict, review the original before proceeding. Choose Review answer and approve each proposed update separately. Unapproved combined messages stay in memory until you leave Questions. Use the one-answer mode for a saved pending reply.

Run `node --experimental-strip-types evaluation/communication.mjs` and `python -m pytest e2e/test_communication.py` with the local app running on port 8050.

## Questions and briefs

Review your findings before generating questions. Once questions or a draft brief are saved the review locks to protect source references. Copy questions takes up to five unanswered items in impact order. Copy message uses the editable preview. Matching uses rules and can miss unfamiliar phrasing or answers combined into a single sentence. Review any proposed changes before approval.

Open Brief to edit a working draft. Changes to tasks are attributed to manual input. Approve a version to preserve a snapshot. The version picker controls which content gets copied or downloaded as Markdown. All versions remain in browser storage and project JSON. To move from an earlier local port, export your project there and import it here.

## Scope Forks

Choose Compare options after reviewing a request. Each open unclear finding can be compared using two suggested approaches. The API verifies the phrase against the original and applies topic templates. Unknown topics compare including or excluding the work. Neither option is evidence. Choose one approach, ask about both, or suggest something else. Copy the question or transfer it to Questions. The sample creates a separate editable project for this step.

Enter the actual client response in Questions. Approving the proposed update resolves the fork. A bare option letter is ambiguous, so obtain a reply that describes the choice. Switching topics clears unsaved preview text. A question transferred to Questions is saved in your browser.

## Change review

Approve a brief before comparing a later request. A pending item is saved with Keep pending. Decisions made on the sample create an editable copy. The browser sends the request, latest approved brief and relevant sources to the API. NetworkX traces exact source spans through decisions to tasks. English topic rules and word overlap propose likely matches. Tasks sharing the same span are linked. Budget and timing topics flag the entire delivery. Suggestions may overmatch or miss indirect dependencies. Correct the checkboxes before deciding.

Reject leaves the brief unchanged. Accept creates a review note in the working draft and flags matching tasks without changing their text. Check any exclusions, edit the scope manually, and review each flag before approving a new version. Unmatched requests never add deliverables automatically. History stays in project JSON. A pending request is rechecked against a newer approved version when reopened.

