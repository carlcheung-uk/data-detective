# Data Detective

[Play the game](https://carlcheung-uk.github.io/data-detective/)

A short browser game about spotting bad cells in fictional operations spreadsheets. You play a night clerk at **Hearth & Crate**, a made-up wholesaler. Each case is a bin count, delivery log, purchase ledger, or a delivery note set beside its invoice. Most of the grid is clean. A few cells are not. Find them before the clock runs out.

The tone is a detective's desk: case files, a magnifying glass, stamps, and a typewriter voice, laid over ordinary spreadsheet grids. All of the companies, people, and orders are fictional.

## How to play

1. Open the cabinet and pick a case. Case 01 is the gentlest. Later cases add rows, quieter mistakes, and, from case 03, two sheets at once.
2. Tap or click the **cell** that is wrong. Descriptions, customer names, suppliers, and depots are notes, not buttons.
3. The counter shows how many errors are left. It does not show where they are.
4. A correct cell stamps **Found** and builds a combo. Points climb 100, 150, 200, 250, up to 400.
5. A wrong cell costs **60 points and 5 seconds**, and the combo breaks. Tapping a cell you already solved does nothing.
6. Open the **crib sheet** if you need the town area codes or the SKU catalog.
7. **File the case** to finish early. When the clock hits zero, or when every error is found, the case file opens.

The debrief gives one plain sentence for every error you found or missed, and highlights the cell.

### What counts as a bad cell

- On-hand stock below zero
- A consignment, PO line, or SKU written more than once
- A postcode that is not a valid UK format
- A real postcode filed under the wrong town (the town is the part that is right)
- A date that is not a real calendar day, such as 31 February
- A delivery or expected date before the order date
- A line net that is not quantity times the unit price
- VAT that is not 20% of the printed line net, to the nearest penny
- A sheet total that is not the sum of the line grosses
- A SKU that is a near-miss of a catalog code, including a 0 written as O
- On split cases, an invoice quantity or postcode that does not match the delivery note. The note is what left the yard. It can still hide an impossible date.

### Stars

Stars are saved in this browser, with your best score for each case.

- **3 stars:** every error, and at most one false lead
- **2 stars:** every error with more false leads, or at least two thirds found
- **1 star:** at least one error found

Clearing the sheet also adds 4 points for each second left.

## Controls

Mouse, touch, and keyboard all work. Cells are buttons: click, tap, or tab to one and press Enter. Tables scroll sideways on a narrow screen, and the first column stays put. A magnifying glass follows the pointer on a mouse. Sound is generated in the browser with the Web Audio API. Mute is on every screen, and the choice is remembered.

## Run it locally

```bash
npm install
npm test
npm run dev
```

`npm run build` typechecks and writes `dist/`. `npm run preview` serves that build.

There are no trackers and no fonts or images loaded from the network. The favicon is a local SVG.

## Tests

Vitest covers postcodes, dates, VAT, line totals, SKU near-misses, error injection, clean sheets, combos, penalties, and stars.

```bash
npm test
```

Rounds are built from a seeded template. The same seed replays the same case. A new visit to a case draws a new seed, so the names, quantities, and placements change. Every injected error is checked against the same audit the game uses, and a clean sheet audits to nothing.

## GitHub Pages

Vite's `base` is `./`, so the built files work from a project site such as `https://<user>.github.io/data-detective/`.

`.github/workflows/pages.yml` runs the tests, builds `dist`, and deploys it with `actions/deploy-pages` when `main` is pushed. In the repository settings, set Pages to **GitHub Actions**.

## Credit

Built by Carl Cheung, based on real operations and data analysis work.

Built with AI tools (Grok Bot and Cursor).
