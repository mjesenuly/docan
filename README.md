# Engineering voice meetings to GitHub Issues

For teams that triage bugs in voice calls and track the outcome in GitHub. The proposed workflow turns a spoken commitment into an editable issue draft with the relevant audio timestamp. A reviewer confirms the destination and approves the issue.

## Request an early pilot

**Pilot price hypothesis: US$19 per team per month for up to four participants and 120 recorded minutes.** The first 15-minute workflow review is free. This is a demand experiment. There is no checkout, payment collection or production service yet.

[Request a 15-minute pilot session](https://github.com/mjesenuly/webfront-final/issues/new?template=pilot-request.yml). Supply a preferred meeting window, team size and the kind of engineering call you handle. The request is public: omit private meeting details and contact information. A maintainer can coordinate through your GitHub handle. A request is counted as a booking intent only after the completed form is submitted.

## Project status and evidence

- [Product reviews and research](docs/product/review-evidence.md)
- [Product specification](docs/specs/PRD.md), [architecture diagram](docs/specs/ARCHITECTURE.md), [data model](docs/specs/DATA_MODEL.md), [OpenAPI 3.1](docs/specs/openapi.yaml)
- [Defense PDF](presentation/final_presentation.pdf) and [measurement plan](docs/load-testing/REPORT.md)
- [Project issues](https://github.com/mjesenuly/webfront-final/issues)

Production and development .kz URLs are pending domain and cluster provisioning. No observed traction, performance or retention is claimed by this page.

## Run the available checks

Use Node 22 from the repository root.

```sh
node tools/check-contract.mjs
node .agents/skills/meeting-decision-review/check.mjs
node .agents/skills/publication-contract-review/check.mjs
```

See [AGENTS.md](AGENTS.md) for repository rules. Application start and deployment commands will be added with the implementation.