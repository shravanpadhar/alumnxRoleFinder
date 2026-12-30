# alumnxRoleFinder

**Ask about Alumnx. Find the role that fits your resume.**

A WhatsApp-style AI agent for Alumnx AI Labs. It answers questions about programs, cohorts and careers from the Alumnx Knowledge Base, shows the source of each answer, and says so when the answer is not there. Send a resume and it ranks live openings from the Alumnx Jobs portal, with a reason for each match.

- **Live link:** not deployed yet
- **Dashboard:** `/dashboard`. The passcode is shared in the submission form. `/dashboard/sample` shows made-up data and needs no passcode.

## The customer and the problem
| Who | Problem | What this does |
| --- | --- | --- |
| Prospective learner | Facts sit in a long document | Answers in chat, with the source section |
| Job seeker | Hundreds of roles, many senior or US-only | Reads the resume, filters, ranks and explains |
| Alumnx team | No view of questions, satisfaction or AI cost | Dashboard with question types, sentiment, tokens and cost |

## How it works
See [docs/architecture.md](docs/architecture.md) for the diagram and [docs/decisions.md](docs/decisions.md) for the reasons.

| AI step | What it does | Models, in order | Without AI |
| --- | --- | --- | --- |
| Understand question | Intent, category, standalone question | Gemini 3.1 Flash-Lite, gpt-oss-20b, Gemini 3.5 Flash-Lite | Keyword rules |
| Write answer | Reply with source IDs | Gemini Helium, 3.5 Flash-Lite, 3.1 Flash-Lite, gpt-oss-120b, gpt-oss-20b | Closest section, word for word |
| Read resume | Skills profile | gpt-oss-120b, gpt-oss-20b on Groq | Skill dictionary |
| Review jobs | Reasons, and removal of poor fits | gpt-oss-20b, gpt-oss-120b on Groq | Template reasons |
| Judge sentiment | Only where nobody gave feedback | Gemini 3.1 Flash-Lite, 3.5 Flash-Lite | Stays pending |
| Update memory | Short summary of long chats | Gemini 3.1 Flash-Lite | Last messages only |

An optional **Application Kit** (`FEATURE_APPLICATION_KIT=true`) shows the full job next to your resume with weak lines in red, then creates an ATS-friendly version with its new estimated score, a Word download, an Apply link and outreach drafts.

## Measured results
Measured on 29 December 2026 with real Gemini and Groq keys, on a local production build (not yet on Vercel):

| Measure | Result |
| --- | --- |
| Passed | 40 of 40 |
| Reply time, median / 95th percentile | 5.1 s / 13.7 s |
| Average tokens per question | 8,572 |
| Average estimated cost per question | $0.00259 at list price |

Two earlier runs the same day passed 39 and 38. Each failure was fixed before the next run, so this set also guided development and is not an independent benchmark. AI replies vary between runs. All answers are in `evals/results.md`. To measure a deployed site, run `npm run evals -- https://your-site.vercel.app`.

## Run it
Needs Node 22 or later and free accounts with Neon, Google AI Studio and Groq.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

1. Run `db/schema.sql` in the Neon SQL Editor.
2. `npm run kb` refreshes the Knowledge Base. A copy is already in `kb/`.
3. `npm run mcp:inspect` checks the jobs portal connection.
4. `/api/health` shows what is configured, as yes or no only.

Tests: `npm run typecheck` and `npm test`.

## Privacy and security
- Resume files are read in memory and discarded. Names and contact details are removed before AI, as far as code can detect them, and are not stored.
- Resume text goes to Groq and the Alumnx Jobs portal, never to free-tier Gemini. A structured skills profile, without contact details, is sent to Gemini to answer follow-up questions.
- Keys and the MCP link exist only in environment variables. Only the two search tools can be called.
- Signed cookies, an origin check on every write, rate limits, and per-user filtering on every read.

## Limitations
- The fact guard checks numbers, dates, money, links and source IDs. It does not prove that every sentence is supported.
- Free AI quotas suit a demo, not a public launch.
- Scanned resumes are not supported, because there is no OCR.
- History is tied to one browser.
- Google requires paid Gemini for users in the EEA, Switzerland and the UK. This demo is meant for India.

## Credits
Built by Shravan Padhar for the Alumnx AI FDE Talent Hunt. Independent project, not an official Alumnx or WhatsApp product. Knowledge Base text belongs to Alumnx AI Labs.
