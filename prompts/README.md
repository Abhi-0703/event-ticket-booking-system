# AI chat history

This folder holds the complete, unedited history of the AI sessions used to build this
project, as required by the assessment brief.

## Files

| File | |
| --- | --- |
| `transcript.jsonl` | The full conversation, one JSON object per line. |
| `metadata.json` | Session metadata produced alongside it. |

## Tool

**Claude Code** (Anthropic), running the Claude Opus 5 and Sonnet 5.5 models, in the Claude
desktop app. One session covers the whole project, from reading the brief through to this
file.

The transcript is Claude Code's own export format, written by the app's
*Export session* action — not a transcription, summary or reconstruction. Every prompt I
sent and every response, tool call and tool result is present in order.

## Reading it

It is a JSON Lines file: each line is a self-contained JSON object. Lines with
`"type": "user"` are my prompts; `"type": "assistant"` are Claude's replies, including its
tool calls. The remaining types are the app's own bookkeeping.

To skim just the conversation:

```bash
jq -r 'select(.type=="user" or .type=="assistant") | .type' prompts/transcript.jsonl | uniq -c
```

## Redactions

The brief permits redacting credentials, personal information and local file paths. Exactly
two substitutions were applied, and nothing else was changed:

| Original | Replaced with | Occurrences |
| --- | --- | --- |
| My email address | `<email redacted>` | 6 |
| My macOS username, in file paths and the project directory name | `<user>` | 6,309 |

No credentials appear in the transcript — it was checked for API tokens before export. The
database password visible in it is `ticketing`, the local development credential that is
already committed in `backend/.env.example`, and the demo account password `Password123!`
is the one the seed script prints and the README publishes.
