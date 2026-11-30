// Self-test and benchmark (tests only): searches one gene in the app's page and reports how long
// it takes until every panel has finished, and in which state each panel ended. The same file is
// run by the Go app's self-test mode and by the Electron benchmark, so both are timed the same
// way. Whoever runs it first defines window.__vsReport(name, value) and window.__vsGene.
(async () => {
  const report = (name, value) => window.__vsReport(name, String(value));
  const panels = () => [...document.querySelectorAll('[data-panel]')];
  const allAre = (test) => panels().every((p) => test(p.dataset.state));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Wait until the app itself has started: the page has finished loading and the app has filled in
  // its version label. (The desktop shell can report "page ready" a moment before the app's code
  // has run; searching then would go nowhere.)
  const started = () =>
    document.readyState === 'complete' && document.getElementById('env-label')?.textContent;
  const waitStart = performance.now();
  while (!started()) {
    if (performance.now() - waitStart > 30_000) {
      await report('error', 'the app did not start within 30 s');
      await report('done', 'yes');
      return;
    }
    await sleep(20);
  }

  const input = document.getElementById('gene-input');
  input.value = window.__vsGene || 'TP53';
  const t0 = performance.now();
  document.getElementById('search-form').requestSubmit();
  // First wait until the search has started (every panel loading), then until all have finished.
  while (!allAre((s) => s === 'loading') && performance.now() - t0 < 2000) await sleep(5);
  while (!allAre((s) => s && s !== 'loading')) {
    if (performance.now() - t0 > 200_000) {
      await report('error', 'timed out after 200 s');
      break;
    }
    await sleep(10);
  }
  await report('load-ms', Math.round(performance.now() - t0));
  const states = Object.fromEntries(panels().map((p) => [p.dataset.panel, p.dataset.state]));
  await report('states', JSON.stringify(states));
  await report('done', 'yes');
})();
