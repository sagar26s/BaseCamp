# Team roles and work plan

Fill in names and GitHub usernames. Every member should push their own commits for the parts they own.

| Member | GitHub | Owns | Commits expected in |
|---|---|---|---|
| Sagar Surati | | Cost model and calculator (`app/`), CI/CD and deployment | `app/`, `.github/` |
| Kanishk | | Official AWS and GCP pricing-calculator estimates, evidence table, review of the case-research sections | `docs/calculator-entry-sheets.md`, `docs/calculator-exports/` |
| Dharm | | Mini-repatriation lab on a real S3 bucket and VM; latency, scaling and cost measurements | `lab/`, `results/` |

## Mapping to the course plan

| Week | Course deliverable | Where it lives |
|---|---|---|
| 1 | One-page summary of sources, case salient points | Report, Section 1 and Appendix A (source dossier) |
| 2 | 10-page report: architecture diagram, problem, solution, exercise plan, roles | Report, Sections 2–6; `docs/architecture.md`; this file |
| 3 | Core exercise, experiments, measurements (latency, scaling, cost) | Calculator + `results/RESULTS.md` (E1–E6) + `lab/` (`results/lab-*.json`) |
| 4 | Final report | Report, Sections 7–9 |
| 5 | Viva | Slide deck + Q&A sheet |

## Remaining hands-on steps (need team accounts)

- [x] Enter Sheets A and B (1-yr) in the AWS and GCP calculators, save share links, fill the evidence table (1 Dec 2026). All six evidence rows filled (calculator-variants.md).
- [x] Run the lab against real AWS S3 and commit `results/lab-aws.json` (done 1 Dec 2026, bucket in Sydney because the Free plan allows one region; see `docs/lab-aws-results.md`).
- [x] Enable GitHub Pages: live at https://sagar26s.github.io/BaseCamp/ (in the README; add it to the report).
