# Old AI tools

These are the original game's AI test and training scripts. They are kept until the computer opponents are rewritten, and then this whole folder can go.

They run under JavaScriptCore (`jsc`), not Node, and load the original single-file game in this folder (`engine.js`, `data.js`, `geometry.js`), not the TypeScript engine in `src/`. That copy plays exactly like `src/` does today, but it won't follow your changes.

Run everything from this folder:

```sh
cd old-ai
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc

$JSC stages.js -- 10 150 honest 0                     # stage and exploit tester (see the comment at its top)
$JSC aitest/ab.js -- 20 2000 worthEdict "" 150 1       # paired A/B test of an AI upgrade
$JSC aitest/obs.js -- 10 150 1                         # how the computer courts use cards and events
node train/train.js NAME                               # self-play training of the brain weights
node train/snow.js NAME                                # training against a fast-growing bot
```

`npm run ab` (`tools/ab.ts`) replaces `aitest/ab.js` and gives the same numbers.

| Path | What it is |
| --- | --- |
| `aitest/ab.js`, `ab2.js` | Paired A/B tests of an AI change |
| `aitest/obs.js` | Observes the computer courts' card and event use |
| `aitest/engine_c29.js`, `engine_t65.js`, `engine_t66.js`, `diag5.js`, `diag14k2.js`, `diagc.js` | The snapshot engines and bots that `train/snow*.js` train against |
| `train/train.js`, `play.js` | Self-play training |
| `train/snow*.js` | Training against a snowballing bot |
| `train/hard2_brain.json`, `train/runs/*/brain.json` | Trained brains |
