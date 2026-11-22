# Team roles and work plan

Fill in names and GitHub usernames. Every member should push their own commits for the parts they own.

| Member | GitHub | Owns | Commits expected in |
|---|---|---|---|
| Sagar Surati | | Cost model and calculator (`app/src/model`, UI), deployment | `app/`, `.github/` |
| Member 2 | | Case research, source dossier, report sections 1–4 | `docs/`, report |
| Member 3 | | Pricing-calculator estimates (AWS + GCP), evidence table, exports | `docs/calculator-entry-sheets.md`, `docs/calculator-exports/` |
| Member 4 | | Mini-repatriation lab on a real VM, measurements, report section on results | `lab/`, `results/` |

## Mapping to the course plan

| Week | Course deliverable | Where it lives |
|---|---|---|
| 1 | One-page summary of sources, case salient points | Report, Section 1 and Appendix A (source dossier) |
| 2 | 10-page report: architecture diagram, problem, solution, exercise plan, roles | Report, Sections 2–6; `docs/architecture.md`; this file |
| 3 | Core exercise, experiments, measurements (latency, scaling, cost) | Calculator + `results/RESULTS.md` (E1–E6) + `lab/` (`results/lab-*.json`) |
| 4 | Final report | Report, Sections 7–9 |
| 5 | Viva | Slide deck + Q&A sheet |

## Remaining hands-on steps (need team accounts)

- [ ] Enter Sheets A and B in the AWS and GCP calculators, save share links, export PDFs, fill the evidence table.
- [ ] Run the lab against a real S3 bucket and a VM (`lab/mini-repatriation/README.md`, step 3) and commit `results/lab-aws.json`.
- [ ] Enable GitHub Pages (Settings → Pages → Source: GitHub Actions) and put the live URL in the README and report.
