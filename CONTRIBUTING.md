# Contributing to VariantScope

Thanks for wanting to help. VariantScope is a small, free, educational gene variant explorer, and it is kept simple on purpose. I'm a student maintaining it alone, so replies can take a few days.

## Quick start

You need [Node.js](https://nodejs.org/) 22.13 or newer.

```bash
git clone https://github.com/reeper316099/VariantScope.git
cd VariantScope
npm ci
npm run dev
```

Then open http://localhost:5173 and search a gene such as `TP53`.

## Before you open a pull request

```bash
npm test                   # unit tests, fast, no internet needed
npm run lint               # ESLint
npx prettier --check .     # formatting (npm run format fixes it)
```

The end-to-end tests (`npm run test:e2e`) call the live public APIs, need internet and Google Chrome, and take several minutes. Run them if your change touches the screen or the desktop app, and say in the pull request whether you ran them.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the code is organised.

## Rules that keep the project trustworthy

1. **Never invent, estimate or fill in data.** If a source has no value, show "not available". No fake placeholder data in the app.
2. **Check real responses.** Do not guess an API's fields or behaviour from memory: make a real request and look.
3. **No API keys, no paid services, no backend server.** Data comes straight from the public APIs the app already uses.
4. **Educational only.** No medical advice, and no wording that suggests a variant is harmful to a person. ClinVar's classification is always shown with its source and review status.
5. **Every function gets a one-line comment** saying what it does and why.
6. **Keep the security settings.** The desktop app keeps a strict Content Security Policy, no `eval`, a fixed list of allowed hosts, and the Wails patches that block navigation, new windows and permissions (`desktop/third_party/PATCHES.md`). New hosts or desktop bridge functions need a discussion first.
7. **Ask before adding a dependency.** The stack is small on purpose: vanilla JavaScript modules, Vite, 3Dmol.js, Chart.js, Vitest and Playwright, plus Go and Wails for the desktop app.

## Good places to start

Look for issues labelled [good first issue](https://github.com/reeper316099/VariantScope/labels/good%20first%20issue). If you want to work on something bigger, open an issue or a discussion first so we can agree on the approach before you spend time on it.

## Reporting a bug or asking a question

Use the issue templates for bugs and ideas, and [Discussions](https://github.com/reeper316099/VariantScope/discussions) for questions. Please do not ask for medical advice: VariantScope cannot tell you whether a variant matters for any person, and a doctor or genetic counsellor can.
