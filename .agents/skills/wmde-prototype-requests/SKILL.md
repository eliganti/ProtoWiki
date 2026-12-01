---
name: wmde-prototype-requests
description: How to build a prototype from a WMDE prototype request — a filled-in copy of the team's Figma template "Prototype request" (Setup, Content, version sections with screens and notes, change log, ready checklist), usually uploaded as a PNG export to requests/<name>/. Covers cutting large exports into readable pieces (npm run request:pieces), how to read the template, the no-questions contract with "Assumptions to check", and what to hand back. Use whenever a task mentions a prototype request, a request image, the requests/ folder, or the Figma request template.
---

# Building a prototype from a request

Designers describe a prototype by filling in the team's Figma template
"Prototype request" and exporting it. That request is the whole brief. Build
from it without asking the designer questions, following
[`wmde-prototyping`](../wmde-prototyping/SKILL.md) and ProtoWiki's own skills.

## The contract

- **No questions.** Where the request leaves something out or is unclear, use
  the default (it works like Wikipedia today in ProtoWiki, or does nothing) or
  the simplest reasonable reading. List every such choice under **Assumptions
  to check**, per screen, so the designer can correct it in the next round.
- **One exception: an unreadable request.** If text stays unreadable even in
  the pieces (the export was too small), don't guess: build nothing, say which
  parts you couldn't read, and ask for an export at 1x or larger.
- **Copy is used word for word.** Text in the screens and in Content is final
  unless it's in [square brackets]: that's unfinished copy. Use it without the
  brackets and list it under Assumptions to check.
- **Gallery title and description** come only from the designer's Setup
  fields, word for word. If they're empty or in brackets, leave them out (the
  gallery then shows the folder name); never write your own.

## Where request files go

- `requests/<name>/` on the prototype's branch: the exported PNG(s) as
  uploaded. Any folder name works; the prototype's short name comes from the
  request's Setup.
- Commit the exports, not the pieces: `requests/**/pieces/` is ignored by git
  and made again with the script.
- A request can also come as a Figma link. Read it with Figma's connector if
  it's available (one screenshot per screen keeps text readable); otherwise ask
  for a PNG export.

## Reading a PNG request

AI models shrink every image to roughly 1,500 pixels on its longest side, so a
full-size export (often 6,000 pixels or more) is unreadable as one image.

1. Cut it: `npm run request:pieces -- requests/<name>`. This writes
   `requests/<name>/pieces/<image>/r<row>-c<column>.png`: pieces of at most
   1500 × 1500 pixels that overlap by 100 pixels, rows from the top, columns
   from the left, with `pieces.txt` saying where each piece sits. Pieces that
   show only background are left out.
2. Look at the whole image once for the layout: where the Setup, Content and
   each version section are.
3. Read every piece at full size, row by row. Text that crosses a piece's edge
   is whole in the neighbouring piece (the overlap). Use `pieces.txt` to place
   each piece, for example to see which screen a note sits under.

## What's in a request

- **Read me:** instructions for the designer; may be missing.
- **For the builder:** the request's own copy of the contract above, so it
  travels with every request, whether it arrives as a PNG, a PDF or a Figma
  link. It says what to build; this file adds how to build and hand it back.
- **Setup:** fields with a label, a grey hint listing the choices, and the
  designer's answer in a box. `*` marks required fields. "…" means not filled
  in: use the default.
- **Content:** texts that must be exact (notices, messages, example
  citations), with the screen and element they belong to.
- **Version sections:** "Version A – name", "Version B – name"… Screens are
  named A1, A2… in order, left to right. Later versions often only draw what
  differs, with a note such as "same as A2, except …". The "Today" version
  needs no screens: it's ProtoWiki as it is. An optional "Today" section holds
  screenshots of Wikipedia today (T1, T2…), for reference only.
- **Notes** sit next to or under the screen they describe. Five types:
  - *Interaction*: an element → what happens or which screen comes next.
  - *Behaviour*: a rule (when something shows, how it collapses, …).
  - *Data*: where content comes from: live (which source) or fixed.
  - *Today*: what Wikipedia does now, for comparison. Check it in the real
    code before relying on it (`wmde-prototyping`).
  - *Open question*: something to compare. Make it a switch, so both options
    can be shown.
- **Change log:** after the first build, entries say what to change. A rebuild
  reads only the entries added after the last build.
- **Ready checklist:** if boxes aren't ticked, build anyway and mention it.

## What to build

- One prototype folder, `src/prototypes/<short name>/`
  (`protowiki-create-prototype`), using the Setup's starting point, device,
  article (fixed or live), wiki and user type.
- **Versions:** a small panel built in the prototype's folder that switches
  between "Today" and the request's versions (plus any Open question
  switches), as described under "Team controls" in `wmde-prototyping`. Each
  version also has its own link (`?version=a`); test links (`test=1`) leave
  the panel out.
- What the Setup lists under "Must really work" is real (real Citoid, real
  typing, real search…). What's under "May be fake" may do nothing. Everything
  else works as in ProtoWiki today.
- Screens show the intent; Codex components in a screen become the same Codex
  components in code (`codex-usage`).

## What to hand back

Check desktop, phone (`?skin=mobile`) and dark mode, run `npm run type-check`
and `npm run build`, push the branch and open a draft pull request. Its
description has:

- the preview link, a link per version and a test link per version;
- **Assumptions to check**, per screen;
- **Not built**: anything left out, and why;
- where the request files are.
