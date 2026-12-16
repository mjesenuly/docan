# Skills inventory

| Team skill | Trigger | Actual evidence |
|---|---|---|
| [Meeting decision review](../../.agents/skills/meeting-decision-review/SKILL.md) | Extractor, citation and owner changes | The skill-review CI job validates source references and invokes the evaluator's positive and negative controls. |
| [Publication contract review](../../.agents/skills/publication-contract-review/SKILL.md) | Approval or publication changes | The skill-review CI job checks revision headers, response types and uncertain-state support. |

External usage currently documented: four structured product review documents reference their respective upstream gstack workflows in docs/product. Those are authored reviews and do not establish ten installed GitHub skills. Record each installed external skill's upstream URL, revision, invocation, linked PR and output when actually used.