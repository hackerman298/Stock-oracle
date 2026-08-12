# Stock Oracle

A transparent intrinsic-value calculator. Same model bank a paid valuation site runs,
but every formula is visible, editable, and in one small folder you can read in a
sitting.

```bash
npm install     # once
npm run dev     # opens the app
npm test        # runs the golden-number checks
```

---

## The point

Any valuation site can print a fair value. The number is not the hard part — the
assumptions behind it are, and those are usually buried. This tool inverts that: the
assumptions are the interface, the models are visible, and the two outputs that
matter most are the ones showing how fragile the answer is.

Three things here that a black-box tool does not give you:

- **The sensitivity grid.** A 20-year DCF is very nearly a function of two numbers —
  the discount rate and near-term growth — and neither is observable. The grid shows
  the value across a plausible range of both, so you can see whether a conclusion
  survives a reasonable disagreement or evaporates on contact with one.
- **The reverse DCF.** Instead of asking what the stock is worth, it solves for the
  growth rate the current price already implies. This is the only output that does
  not require you to trust the model, because it only inverts it.
- **Refusal.** When an input makes a model meaningless — negative base cash flow, a
  terminal growth rate above the discount rate, negative book value — the model
  returns nothing and says why. It never prints a confident number it cannot stand
  behind. Load the `INTC` sample to see this: it is loss-making with deeply negative
  free cash flow, and the cash-flow models correctly decline to value it.

---

## Layout

```
src/engine/     the finance. Pure functions. No React, no network, no dependencies.
src/ui/         the interface. Reads from the engine, never computes anything itself.
src/data/       sample sheets and default assumptions.
data/*.json     fundamentals, one file per company.
```

The engine knows nothing about where its numbers came from. That is what makes the
formulas auditable — each model is a short function you can point at — and it means a
data source can be added later without touching any finance logic.

### Two conventions that prevent the expensive mistakes

**Units.** Money is absolute dollars (`53100000000`, not `53100`). Rates are decimals
(`0.09`, not `9`). Anything per-share ends in `PerShare`. The UI converts at the
input boundary — millions in the fundamentals form, percent in the assumptions form —
so mixed units never reach a model.

**Levered, not unlevered.** Free cash flow here means *cash from operations minus
capital expenditures*. That figure is already net of interest paid, so it belongs to
equity holders — which means the matching discount rate is the **cost of equity, not
WACC**, and debt is **not** subtracted again at the end. Mixing these up is the most
common arithmetic error in homemade DCFs: you subtract the debt burden twice and get
a value that looks conservative but is simply wrong. Net cash is therefore off by
default, behind a labelled toggle.

---

## The models

| Model | What it does | What to watch |
|---|---|---|
| **DCF-20** | 20 years of levered FCF on tiered growth, discounted. No terminal value. | No terminal value is a real assumption, not a conservative one — it says the business is worth zero in year 21. |
| **Terminal FCF** | Shorter explicit window (default 10y) plus a Gordon Growth perpetuity. | Not "DCF-20 plus a tail" — a different horizon. Warns when the perpetuity is more than 75% of the answer. |
| **DNI-20** | Same as DCF-20 but discounting net income. | **Off by default.** See below. |
| **Mean P/E** | Historical average P/E × normalized EPS. | Mean reversion. Returns nothing on negative earnings. |
| **Mean P/S** | Historical average P/S × revenue per share. | Least sensitive to accounting, least informative about profit. |
| **Mean P/B** | Historical average P/B × book value per share. | Returns nothing on negative book value. |

### Why DNI-20 starts switched off

Discounting net income is not a cash-flow valuation. Net income is not money available
to shareholders: it adds back nothing for reinvestment and includes non-cash charges,
so the model systematically overvalues capital-intensive businesses. It is in the bank
for parity with the sites that publish it, and it is defensible only as an *FCF proxy*
— which holds when capex is close to depreciation and working capital is not swinging.

Rather than just asserting that, the tool measures it: the DNI-20 row reports free
cash flow as a percentage of net income across the available years. Near 100% means
the proxy is behaving. Far from it means the model is valuing earnings that never
arrive as cash. Switch it on once you have looked at that number, not before.

### Why the blend is not a flat median

Six models, but they are not six independent opinions. Three are variants of one cash
flow forecast; three are variants of one mean-reversion assumption. A flat median
across all six mostly reports *which family has more members enabled* — a popularity
contest between correlated models.

The headline number instead takes the median within each family, then averages the
two, so the cash-flow view and the multiples view each get one vote regardless of how
many models are ticked. The flat median is shown alongside it so the difference is
visible rather than hidden.

### The base-year knob

`FCF base` — latest year, 3-year average, 5-year average, or manual — is the most
consequential input here, and the one valuation sites never disclose. A cyclical or
heavy-capex business can post a freak latest year that a 20-year model then compounds
into nonsense. It defaults to a 5-year average and is a visible control, not a
hardcoded choice.

---

## If you are selling options

Set **Judge it against → If assigned**, then enter the strike and the premium
collected. Everything downstream — margin of safety, the sensitivity colours, and the
implied growth rate — is then measured from `strike − premium`, your real cost basis,
rather than from the market price.

That reframes the question from "is this cheap today?" to the one that actually
matters when you are short a put: *if this gets put to me at that strike, am I happy
owning it at what it cost me?* The reverse DCF is the sharpest form of the answer —
it tells you what growth rate you would be underwriting at that basis.

---

## Data

Right now: **manual entry**. Enter fundamentals in the form, in millions. Nothing to
configure, no API keys, no rate limits, works offline.

The intended next step is a fetch script rather than a live API:

```
npm run fetch INTC   →  hits SEC EDGAR + a price source, writes data/INTC.json
```

The app only ever reads static JSON, which is why the manual form and the fetcher
produce the identical shape (`data/*.json`). That kills a whole class of problem: no
CORS, no keys in the browser, no rate limits, no backend to host — and every number
lands in a file you can open and correct by hand when a tag mapping is wrong, which it
eventually will be.

Notes on sources, if you build that script:

- **EDGAR** (`companyfacts`) is the real free source for fundamentals — official, no
  key, full history. Two catches: it has **no price data at all**, so the three mean
  multiple models need a second source regardless; and it requires a declared
  User-Agent header, which browsers forbid setting. That is what forces this to be a
  script rather than something the page does at runtime.
- **XBRL tags are not uniform.** Free cash flow is not a tag — it is operating cash
  flow minus capex, and filers use different capex tags. Every EDGAR-based tool
  maintains a hand-tuned tag priority list. That is the real cost, not the parsing.
- **Free API tiers** (Alpha Vantage, FMP, Finnhub) demo well and break in use. Limits
  and available endpoints have repeatedly been cut. Verify current terms before
  depending on one.
- **Historical mean multiples are the hardest piece to source for free**, since they
  need a price *history* joined to a fundamentals history. Expect those three fields
  to stay manual longest.

Every sheet carries a `verified` flag. While it is false the app shows a banner —
placeholder figures producing confident-looking output is the main way a tool like
this misleads you. Both bundled samples are unverified on purpose: `EXMPL` is openly
fictional, and the `INTC` figures are approximate and must be replaced from filings
before they mean anything.

---

## Tests

```bash
npm test
```

These are golden-number checks, not coverage theatre. The one they exist for: a flat
$100 stream for 20 years at 10% must price at **$851.36**, the textbook annuity. If
year 1 were discounted at t=0 instead of t=1, every valuation in the app would be
about 10% high and nothing on screen would look wrong. The suite also round-trips the
reverse DCF against the forward model, checks dilution against a closed form, and
asserts that bad inputs return nothing rather than a number.

---

## Not built

- No data fetching yet — manual entry only.
- No analyst consensus, so years 1-5 growth is your input rather than a seeded default.
- Nothing is saved between sessions; edits live in the page. Export by editing
  `data/*.json` directly.
- No WACC calculator. The discount rate is a knob you set, which the sensitivity grid
  exists to keep honest.
