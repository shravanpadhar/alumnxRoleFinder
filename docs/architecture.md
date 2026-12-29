# Architecture

One Next.js app on Vercel. A router picks one branch, a few tools fetch facts, and one step writes the reply. `docs/architecture.png` is the same diagram as an image.

```mermaid
flowchart TD
    U["User in WhatsApp-style chat"] --> API["Next.js API on Vercel<br/>session, limits, contact-detail redaction"]
    API --> MEM[("Neon Postgres<br/>history, memory, usage")]
    API --> RT{"Router<br/>intent, category, standalone question"}

    RT -->|"program, cohort or career question"| KB["Knowledge Base tool<br/>about 5,000 words, by section"]
    RT -->|"job search"| MCPK["Jobs tool<br/>search_jobs_by_keyword"]
    RT -->|"question about shown jobs"| CTX["Saved profile and last job list"]
    RT -->|"greeting or off topic"| TPL["Short fixed reply"]

    U -->|"PDF or Word resume"| RES["Read in memory, remove contact details,<br/>extract profile, discard file"]
    RES --> MCPR["Jobs tool<br/>search_jobs_by_resume plus keyword searches"]
    MCPK --> RANK["Rank jobs<br/>merge, filter, score, explain"]
    MCPR --> RANK
    ALX["Alumnx Jobs MCP server"] <--> MCPK
    ALX <--> MCPR

    KB --> ANS["Answer writer"]
    CTX --> ANS
    ANS --> G{"Fact guard<br/>sources, numbers, dates, links"}
    G -->|"pass"| OUT["Reply with sources"]
    G -->|"fail, one retry"| ANS
    G -->|"fails again"| SAFE["Says it cannot confirm,<br/>gives Alumnx contact"]
    RANK --> OUT
    RANK -.->|"user picks one job"| KIT["Application Kit, bonus<br/>ATS match, red-marked changes,<br/>resume download, outreach drafts"]
    KIT --> TF{"Truth check<br/>no new skills or numbers"}
    TF --> OUT
    TPL --> OUT
    SAFE --> OUT
    OUT --> U
    OUT --> MEM

    U -->|"Happy, Neutral, Not happy"| MEM
    MEM --> SENT["Sentiment evaluator<br/>only where no human feedback"]
    SENT --> MEM
    MEM --> DASH["Dashboard<br/>questions, sentiment by source, tokens, cost"]
```
