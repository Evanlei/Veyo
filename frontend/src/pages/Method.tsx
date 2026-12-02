import { Item, Stagger } from "../components/ui";

const STEPS = [
  {
    n: "01",
    title: "Mark what the campaign needs seen",
    body: "Draw up to eight targets per variant — product, headline, logo, call to action — and give each a priority. Annotations are stored per variant in PostgreSQL.",
  },
  {
    n: "02",
    title: "Set the campaign plan",
    body: "An objective sets a weight per role: awareness leads with the logo, consideration with the product, conversion with the call to action. Target weight = role weight × priority.",
  },
  {
    n: "03",
    title: "Predict attention",
    body: "DeepGaze IIE produces a fixation probability map on the creative's own pixel grid. Veyo measures each target's attention share, its area share, and their ratio.",
  },
  {
    n: "04",
    title: "Test one controlled change",
    body: "An experiment adjusts brightness, contrast, saturation, or sharpness inside one target, analyzes original and revision with the same model and plan, and stores the measured change.",
  },
  {
    n: "05",
    title: "Ask for a second opinion",
    body: "Optionally, a LangChain chain sends the ad and its numbers to Claude, which proposes up to three experiments within those bounds. Suggestions stay hypotheses until measured.",
  },
];

const TERMS = [
  ["Attention share", "Predicted fixation probability inside a target. Not a percentage of viewers, clicks, or sales."],
  ["Relative attention", "Attention share ÷ area share. 1× is the image average per pixel; 2× is twice that."],
  ["Priority share", "The campaign-weighted mean of target attention shares."],
  ["Priority lift", "Weighted attention ÷ weighted area. Above 1× means the plan's priorities get more than their pixel share."],
  ["Aligned", "The plan's top-weighted target is also the one with the most predicted attention."],
  ["pp", "Percentage points. +0.4 pp means 23.4% → 23.8%, not a 0.4% improvement."],
];

export function Method() {
  return (
    <main className="mx-auto max-w-2xl px-5 pt-14 pb-24 sm:px-8">
      <Stagger className="space-y-10">
        <Item>
          <span className="eyebrow">Method</span>
          <h1 className="mt-2 text-3xl leading-snug tracking-tight sm:text-4xl">
            One model, one plan, <strong className="font-semibold">one change at a time.</strong>
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-foreground/80">
            Veyo doesn't produce a single “better ad” score. It shows where a saliency model predicts attention, compares
            that against what the campaign says matters, and measures the effect of small, reversible edits.
          </p>
        </Item>
        <Item>
          <ol className="space-y-6">
            {STEPS.map((s) => (
              <li key={s.n} className="flex gap-4">
                <span className="tabular pt-0.5 font-mono text-xs text-faint">{s.n}</span>
                <div>
                  <h2 className="font-semibold tracking-tight">{s.title}</h2>
                  <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Item>
        <Item>
          <hr className="mb-8 border-border" />
          <h2 className="eyebrow">Reading the numbers</h2>
          <dl className="mt-4 divide-y divide-border">
            {TERMS.map(([term, def]) => (
              <div key={term} className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
                <dt className="text-sm font-medium">{term}</dt>
                <dd className="text-sm leading-relaxed text-muted">{def}</dd>
              </div>
            ))}
          </dl>
        </Item>
        <Item className="rounded-[22px] card p-5 text-[13.5px] leading-relaxed text-muted">
          <strong className="font-semibold text-foreground">Limits.</strong> Heatmaps show spatial intensity, not gaze
          order. These results don't establish human attention, brand recall, or conversions. Inference failures are
          reported, never replaced with a fabricated map, and losing experiments stay visible.
        </Item>
      </Stagger>
    </main>
  );
}
