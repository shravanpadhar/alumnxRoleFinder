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
| MCP arguments | Read from the schema the portal publishes, at run time | If no field clearly fits, the call fails instead of guessing |
| MCP connection | Searches that run together share one connection, with up to two quick retries | The portal answered 503 to 8 new connections at once; 5 calls on one connection all worked |
| Keyword search | If a phrase finds nothing, its last word is searched | The portal matches the exact phrase: "data analyst" found 0 jobs and "analyst" found 3 |
| Place in a search | Filtered in our code, with old and new city names | The portal has no location input |
| Jobs all rejected by the AI review | The closest three are shown as partial matches | An empty list hid usable jobs |
| Job list without a resume | The skill part is left out of the score | Otherwise every keyword search would score low for having no skills |
| Skill names | Compared in a standard form, shown in the resume's own wording | "RAG" reads better than "retrieval augmented generation" |
| Name removal | Also handles a name on the same line as contact details, and any letter case | Common resume layouts |
| DOCX size check | Entries are really unzipped against a 30 MB budget | Sizes declared inside a zip file can be false |
| TypeScript 5 | Same major version as `create-next-app` 16.5 | The specification says not to force a newer one |
| Content-Security-Policy | Allows inline scripts | Next.js and the theme script are inline. A nonce would make every page dynamic |
| Evaluation chats | Marked as tests only when the request also has a dashboard session | Visitors must not be able to hide chats from the dashboard |
| Answer model | Gemini Helium is tried first, then the specified Flash-Lite models | Stronger and free, and better on a Hinglish question in a small trial on 29 December 2026. It was often overloaded (503), so it has a 6.5-second limit and rests for a minute after a failure. Its list price is higher, so estimated cost per answer is higher |
| Router backup | 3.5-second limit, then gpt-oss-20b on Groq | With real keys on 29 December 2026, Gemini sometimes took over 20 seconds here. In 40 questions, successful calls took 1.4 s (median) and Groq 0.7 s |
| Optional keys | The site runs without AI or MCP keys and uses the fallback paths | `/api/health` shows which keys are missing |
| Chat look | WhatsApp layout, colours, wallpaper and message styles, with our own name, profile picture and drawings | The guide asks for a web app that replicates the WhatsApp chat experience. The logo is not used, so nobody mistakes it for an official product |

## MCP input schemas and response shape
Recorded on 29 December 2026 with `npm run mcp:inspect`. Samples are in `tests/fixtures/`.
- `search_jobs_by_keyword`: `keyword` (string, required), `topN` (number, default 10)
- `search_jobs_by_resume`: `resumeText` (string, required), `topN` (number, default 10)
- Replies are plain text: a numbered bold title, one line of `Label: value` parts split by "|", then `Apply: <link>`. Only the resume search includes the company and skills.

## Application Kit flow
- The review opens straight from the job: full description, resume, weak lines in red. One button applies every suggestion, and each can be edited or undone. The download still needs "I have checked that every line is true".
- Skills the job asks for are never added by the AI. The user can tick the ones they really have.
- The portal search returns a one-line summary, so the full description is read from the public job page on alumnx.com (its `JobPosting` data). No other address is allowed.
- Lines are grouped by rules when the layout is clear, so a review normally needs one AI call instead of two. Creating the new resume and its score needs none.

## Open questions for the organisers
- The Knowledge Base and the Participant Guide give different hunt dates. The assistant uses the Knowledge Base and adds "Please confirm dates on the hunt page."
- May the Knowledge Base text be in a public repository?
- May the project keep the Alumnx name and colours after the hunt?
