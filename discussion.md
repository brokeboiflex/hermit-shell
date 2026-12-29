# Discussion: drop the Bible, look at syncing rules and memory

Date: 2026-12-24. This records a conversation. It is not a plan, and nothing in it has been built.

## Where it stands

| Topic                           | State                                                                     |
| ------------------------------- | ------------------------------------------------------------------------- |
| The Bible as a built-in feature | **Decided: drop it.** Removal has not started.                            |
| The Bible as a skill            | Suggested as a cheap replacement. Not chosen.                             |
| Syncing rules and memory        | **Direction the owner likes.** Not scoped, not approved for building yet. |

"Rules" means the instruction files: `AGENTS.md`, `CLAUDE.md` and the like. "Memory" means the notes
an agent writes for itself between sessions.

## Why the Bible goes

The owner's reason: a knowledge base inside the app is bloat for some people and an already solved
problem for others.

- **Solved for others.** Obsidian's Git plugin has
  [about 3.6M downloads](https://community.obsidian.md/plugins/obsidian-git) (downloads, not active
  users).
- **Bloat for some.** The Bible row is in the sidebar on every standalone computer, connected or not.
  The code is about 7,000 lines across the agent, desktop and iPhone.
- **Not used.** It shipped on 2026-12-05. On 2026-12-24 the owner's own Bible still held only its
  starting `RULES.md`.
- **Not safe yet.** A review on 2026-12-24 found ways it loses text (see "Lessons").
- **It can't become a plugin.** Hermit plugins hold only skills and run no code, so a plugin could not
  sync in the background or add a page.

General data on unused features points the same way but is weak: Pendo's
[2019 report](https://www.pendo.io/resources/the-2019-feature-adoption-report/) says 80% of features
are rarely or never used, and Pendo sells feature tracking.

### What removal covers

- hermit-agent: the `bible` module, its config, routes, peer message, prompt paragraph and tests. The
  Bible sections in `API.md` and `API_P2P.md` need the owner's explicit approval to edit.
- hermit.bot: the page, the settings section, both stores, the blueprints, the sidebar row, and
  section 8 of `docs/devices.md`.
- hermit-mobile: the Bible screens, "Save to Bible", and the share extension's Bible target.
- The private notes repository holds only `RULES.md`. Deleting it is the owner's call.

## The better problem: rules and memory that follow you

There are two separate problems here.

**1. Across tools on one computer.** Each agent reads its own file, so the same rules are kept by hand
in several places and drift apart. The owner's own setup shows it. `~/.claude/CLAUDE.md` says it
mirrors `~/.codex/AGENTS.md`, but on 2026-12-24 only 8 sections matched, 6 were only in the Codex file
and 5 only in the Claude file. Hermit's own global `AGENTS.md` was empty.

**2. Across computers.** Rules and memory stay on the computer where they were written. The owner's Mac
had 248 Claude Code memory files in 29 projects, and a separate set of Codex memories.

### Evidence of demand

Checked on GitHub on 2026-12-24, in the Claude Code repository:

- [#22648](https://github.com/anthropics/claude-code/issues/22648), open, 58 thumbs up: sync global
  `CLAUDE.md`, rules, commands, settings and keybindings.
- [#25739](https://github.com/anthropics/claude-code/issues/25739), open since February, 33 thumbs up,
  44 comments: carry project memory between computers.
- [#28276](https://github.com/anthropics/claude-code/issues/28276), closed as completed, 24 thumbs up:
  choose where memory is stored. Claude Code now has `autoMemoryDirectory` for this.

How much weight this carries:

- The demand is real but modest. These are votes from people who file issues, not a market size.
- The two issues first quoted in the conversation (#26045, #64081) are closed duplicates with no votes.
  The three above are the ones to cite.
- No maintainer reply turned up in #22648 or #25739. Anthropic or OpenAI could still ship this
  themselves, which is the main risk to building it.
- A title search of the Codex repository found no matching requests.

### What the tools allow

- **Claude Code** ([docs](https://code.claude.com/docs/en/memory)): `CLAUDE.md` can import other files
  with `@path`. It reads `AGENTS.md` by default only when there is no `CLAUDE.md`. The memory folder
  can be moved with `autoMemoryDirectory`.
- **Codex** ([docs](https://developers.openai.com/codex/memories)): memories live under `~/.codex`, are
  off by default, and are described as generated state that should not mainly be edited by hand. The
  docs describe no sync between computers.

### Who else does it

- [dry-bag/drybag](https://github.com/dry-bag/drybag), 2 stars, active in December 2026: rules, skills,
  hooks and memory notes for Claude Code and Codex, kept in your own git repository. It is the closest
  match found, so look at it before building.
- [perfectra1n/claude-code-sync](https://github.com/perfectra1n/claude-code-sync), 107 stars: syncs
  conversation history. A
  [request to sync memory too](https://github.com/perfectra1n/claude-code-sync/issues/101) was closed
  as not planned.

### What Hermit already has

- **Import from five tools** (protocol 40): Claude Code, Codex, Antigravity, OpenCode and Grok CLI. The
  daemon reads their rules, skills and MCP servers on its own computer. It uses at most one tool's
  rules file at a time and never writes to any of them.
- **Linked computers** that already talk to each other directly and can send files.
- **Its own rules document**, editable in Settings.
- **An agent memory module**, still uncommitted work in hermit-agent on 2026-12-24. Whether it should
  sync between computers has not been looked at.

So reading rules on one computer exists. Writing them back to other tools, and moving rules or memory
between computers, does not.

## Lessons from the Bible

Each of these was reproduced against the real code on 2026-12-24:

1. **Never merge in the live folder.** An edit saved during a failed merge was erased.
2. **Check the result, not the exit code.** Git reported success and left conflict markers, which were
   then sent to every computer.
3. **Don't copy deletions blindly.** Emptying the folder emptied it everywhere.
4. **"Synced" must mean the contents match.** It was shown for a folder whose files never synced.
5. **One bad file must not stop the rest.** A single unusual folder blocked every note.

Also seen: the limit on automatic merge runs did not hold, so a failing merge kept starting new ones.
Keep model runs out of routine syncing.

## Open questions

1. **Does Hermit write to other tools' files?** On 2026-12-19 the owner wanted rules and memory managed
   only for Hermit Agent, not for Claude Code or Codex. Naming `CLAUDE.md` now points the other way.
   This decides everything else.
2. **Which problem comes first?** One computer and many tools, or many computers?
3. **Which copy wins?** One main rules document that feeds every tool is simpler than merging several.
4. **What must stay on one computer?** Rules often contain paths that are wrong elsewhere, such as Mac
   paths on a Windows PC. Settings files can hold secrets.
5. **How is a project recognized on another computer?** Claude Code files memory by folder path, which
   differs between computers. The git remote address is one candidate.
6. **Direct or through a shared store?** Linked computers must both be on. A git repository works any
   time but brings back the Bible's merge problems.

## Suggested first step

Rules only, on one computer: one main document, a view of how each tool's file differs from it, and an
update that shows the change before writing. It needs no sync or merging, and it would fix drift the
owner has today. Moving the document between computers can come next, and memory last, because it is the
hardest.

This is a suggestion from the conversation. The owner has not agreed to it.
