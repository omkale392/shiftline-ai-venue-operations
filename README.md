# Shiftline · Venue incident triage and shift handover

[**Open the live demo on Vercel**](https://shiftline-vercel-drop.vercel.app/) · [Architecture](ARCHITECTURE.md) · [Model card](MODEL_CARD.md) · [Connect an assistant](integrations/README.md)

**A shift supervisor sees a printer fault at kiosk 04. Is it the same problem the previous shift already sent to field support?**

Shiftline helps venue staff decide when a new fault report belongs to an existing maintenance job. A supervisor can inspect the evidence, link a repeat report or open a separate ticket. The next shift sees who owns the work, what staff have already tried and which reports still need attention.

All venues, reports and assets are fictional. This is a portfolio prototype. No employer systems, operational records or customer data are involved.

## See it in 60 seconds

1. [Open Dublin Central](https://shiftline-vercel-drop.vercel.app/). On report **R-218**, select **View evidence**. The model scores the printer category. A separate rule finds the one active printer ticket for kiosk K-04 at this venue.
2. Close the evidence panel and choose **Link to SL-1042**. The review queue drops from five to four. The venue still has four active tickets.
3. Open **Handover** and find **SL-1042**. The next shift can see that staff already changed the paper roll and the printer still fails to feed.

## Test the edge cases

| Try this | Expected behaviour |
| --- | --- |
| In **Operations**, switch to **Cork Quay** and select the Kiosk 04 report in **Review queue**. | The same asset ID points to Cork’s ticket **SL-1037**. The Dublin ticket is excluded. |
| Select **New report**, **Safety alert**, then **Analyse report**. | Smoke behind a display triggers urgent duty manager review. Linking is disabled. The demo sends no alerts. |
| Select **New report**, **Vague note**, then **Analyse report**. | The description gives too little evidence to choose a fault. A person must classify it. |
| Open **Model lab**, run the evaluation and filter for **Misclassifications**. | The model misreads a purple stripe on a screen as a safety issue. Its low score sends the report for review. |
| Use **Reset demo** in the footer. | The original reports and tickets return in this browser. |

No account, API key or paid inference service is required. Changes survive a refresh in the same browser. Visitors have independent workspaces, so a handover can be copied or exported as text. Only enter fictional information.

## Why use a small model?

Venue staff can describe the same failure in different ways. The model handles variation in their wording. Code checks venue boundaries, ticket status and matching rules. A person owns the decision to combine two reports. Keeping those responsibilities separate makes it possible to change the model without giving it authority over tickets.

| Component | Implementation |
| --- | --- |
| Triage | Python, scikit-learn, TF-IDF features and multiclass logistic regression. JavaScript runs the exported weights locally. |
| Operator workspace | Native browser APIs, ES modules, an SVG venue plan and IndexedDB transactions. |
| Local service | Node.js, a JSON API and SQLite with revision checks and idempotent commands. |
| Assistant access | An optional Python MCP server exposes two read-only tools through stdio. |
| Verification | A separate 48-case evaluation, Python to JavaScript parity checks, workflow tests and a live MCP client test. |

## Run locally

Use Node.js 24. The application has no runtime npm dependencies.

~~~sh
npm test
npm run evaluate
npm start
~~~

Open http://127.0.0.1:8787. This mode stores synthetic work in a local `shiftline.sqlite` file. Stop the process before deleting that file to reset. Set `SHIFT_DB` before launch to choose a separate file. The local server is a single-operator reference implementation with no login. Keep it on loopback.

For the same browser-only mode as the public demo, run the following from the repository root and open http://127.0.0.1:8080.

~~~sh
npm run build
python -m http.server 8080 --bind 127.0.0.1 --directory dist
~~~

## Deploy on Vercel

1. Push the contents of this directory to a GitHub repository. Keep `vercel.json` and `package.json` at its root.
2. Sign in at [Vercel](https://vercel.com/new), choose **Import** for the repository and select the intended team.
3. Keep the root directory at the folder containing `vercel.json`. The project sets the framework to Other, skips package installation, runs `npm run build` and publishes `dist`.
4. Select **Deploy**, then open the production domain in a signed-out window and check the first report and **Model lab**.

For a one-off upload, run `npm run build` and drop the **contents of dist** as a ZIP at [Vercel Drop](https://vercel.com/drop) while signed in. The ZIP must contain `index.html` at its root.

The public app runs inference and IndexedDB in each visitor’s browser. No environment variables, hosted database or model API keys are needed. The optional SQLite API and MCP connector remain local. Browser data is specific to the site origin.

## Reproduce the training run

Python 3.12 is only needed to retrain the model or use MCP. In an isolated Python environment run the following.

~~~sh
python -m pip install -r ml/requirements.txt
python ml/train.py
node scripts/evaluate.mjs
npm test
~~~

`ml/train.py` exports weights and parity fixtures. Training never imports the holdout. See [the model card](MODEL_CARD.md) for limitations and the most informative failure.

## How AI was used to build it

Codex assisted with the interface, synthetic examples, model export, command handling and tests. The acceptance checks are deliberately independent of the UI. A repeated review must produce one event. Two venues with the same kiosk number must stay separate. An assistant must have no tool that can approve a link. The browser score must agree with the original Python model.

Before using this outside a demonstration, review the [deployment boundaries](ARCHITECTURE.md) and test on representative, appropriately authorised data.
