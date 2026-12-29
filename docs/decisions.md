# Decisions

## Main choices
| Choice | Reason |
| --- | --- |
| Whole Knowledge Base in the prompt, no vector database | It is about 5,000 words (roughly 7,800 tokens), so nothing can be missed by retrieval |
| BM25 keyword search | Only for the Groq fallback, whose free limit is 8,000 tokens a minute, and for `KB_MODE=retrieval` |
| No agent framework | One router, a few tools and one answer step are easier to read and explain |
| Rule-based job scores | The same input gives the same order. AI writes reasons and removes poor fits only |
| Fact guard before display | Numbers, dates, money, links and source IDs are checked. The user's own words never count as evidence |
| No token streaming | The guard must run on the whole reply first. Stage events show progress |
| Plain SQL over HTTP | Eight tables and simple queries. No connection pool to exhaust from serverless functions |

## Differences from the specification
| Area | What was done | Why |
| --- | --- | --- |
| MCP arguments | Read from the schema the portal publishes, at run time | The names are undocumented and the personal link was not available during the build. If no field clearly fits, the call fails instead of guessing |
| MCP normaliser | Accepts common JSON field names and "Label: value" text | No real response was available. **Check it with `npm run mcp:inspect` and adjust `lib/jobs/normalize.ts`** |
| Job list without a resume | The skill part is left out of the score | Otherwise every keyword search would score low for having no skills |
| Skill names | Compared in a standard form, shown in the resume's own wording | "RAG" reads better than "retrieval augmented generation" |
| Name removal | Also handles a name on the same line as contact details, and any letter case | Common resume layouts |
| DOCX size check | Entries are really unzipped against a 30 MB budget | Sizes declared inside a zip file can be false |
| TypeScript 5 | Same major version as `create-next-app` 16.5 | The specification says not to force a newer one |
| Content-Security-Policy | Allows inline scripts | Next.js and the theme script are inline. A nonce would make every page dynamic |
| Evaluation chats | Marked as tests only when the request also has a dashboard session | Visitors must not be able to hide chats from the dashboard |
| Optional keys | The site runs without AI or MCP keys and uses the fallback paths | `/api/health` shows which keys are missing |

## MCP input schemas and response shape
Not recorded yet. Run `npm run mcp:inspect` and paste the printed schemas here, without the link.

## Open questions for the organisers
- The Knowledge Base and the Participant Guide give different hunt dates. The assistant uses the Knowledge Base and adds "Please confirm dates on the hunt page."
- May the Knowledge Base text be in a public repository?
- May the project keep the Alumnx name and colours after the hunt?
