---
name: wmde-prototyping
description: The WMDE design team's rules for building prototypes in its copy of ProtoWiki. Prototype proposals stay in their own folder under src/prototypes/; shared code only gets fixes that make ProtoWiki match today's Wikipedia, offered back to wikimedia/ProtoWiki. Also covers using real Wikimedia services instead of simulations (such as Citoid's PDF support), who sees what, team controls in the settings menu, and the review process. Use before creating or changing any prototype, before editing anything outside src/prototypes/, and when deciding whether to simulate a service.
---

# WMDE prototyping rules

These are decisions the WMDE design team made for its copy of ProtoWiki. They
come on top of ProtoWiki's own skills. Where they differ, these rules win in
this repository.

This copy is the team's starting point for every prototype. When a new copy is
set up (for example under a WMDE organization), bring this folder and the
"WMDE copy" section of `AGENTS.md` along.

## 1. Keep prototypes separate from shared code

A new prototype must start from a clean ProtoWiki that behaves like today's
Wikipedia, without another prototype's ideas built in.

- **Proposals live in the prototype's folder.** Everything that is a design
  proposal goes in `src/prototypes/<prototype>/`: components, data, styles,
  settings panels. Examples: a new notice, a redesigned reference form, copy
  variants, a prototype-specific setting.
- **Shared code only gets fixes.** Shared code (`src/components/`,
  `src/composables/`, `src/styles/`, `src/config.ts`, `src/theme.ts` and the
  like) changes only to make ProtoWiki behave more like the real Wikipedia.
  Examples: the VisualEditor Cite button opening Citoid at the cursor;
  inserted references keeping their template values, so they can be edited.
- **Fixes are generic.** A shared fix has no prototype-specific behaviour or
  names. When a prototype needs to change shared behaviour, add a small generic
  hook (a prop, slot or event) and build the behaviour in the prototype's
  folder.
- **Fixes go upstream.** Offer every shared fix to
  [wikimedia/ProtoWiki](https://github.com/wikimedia/ProtoWiki) as a pull
  request, so this copy doesn't drift. List it in the table below until it's
  merged there.
- **When in doubt, it's a proposal.** Keep it in the prototype's folder and
  ask the designer.

## 2. Use real services where they exist

- **Real before simulated.** Prefer real Wikimedia services, including their
  test features, over simulations.
- **Example, Citoid's PDF support:** add `pdf-support=true` to the Citoid
  request (`/api/rest_v1/data/citation/mediawiki/<url>?pdf-support=true`). For
  a PDF, the result has `"source": ["pdf-mvp"]` and the hostname as both
  `title` and `websiteTitle`. Checked on 30 November 2026. It's the same switch
  testwiki uses (`CitoidPDFSupport` in the Citoid extension).
- **Simulate only what doesn't exist yet,** and make that visible to the team,
  for example in the prototype's settings panel.
- **Demo links:** a prototype may answer one clearly named demo link itself
  (through `citoidLookup`), so a flow can be shown when the service is down or
  refuses a link. Every other input goes to the real service. Example: the
  "Demo PDF link" (and the code "demo.pdf") in `citoid-pdf-flow`.
- **Data for tests:** use fixed article data for user tests, so every
  participant sees the same and API rate limits can't break a session. Live
  articles (`?title=`) are fine for exploring.

### Today's VisualEditor template dialog, for comparison

Checked in VisualEditor's code on 30 November 2026 (`ve.ui.MWParameterPage`,
`ve.ui.MWExpandableContentElement`, `ve.ui.MWTransclusionOutlineTemplateWidget`,
`ve.ui.DesktopContext`):

- The template's description sits under its name, followed by "Templates are
  user-generated and may lack complete descriptions. There might be
  additional information on this template's page." with a link to the
  template's page (new tab).
- A field's description sits between its label and the input. Required
  fields add "Field is required." to it.
- Descriptions longer than 3 lines show 1 line, with a quiet "More" button
  ("Less" when open).
- The options sidebar has "Find field" (searching names, aliases, labels and
  descriptions) and a "Hide unused" / "Show all" button, once a template has 4
  or more options. For a single template, all options show at first.
- There's no preview of the reference in the template dialog.
- Titles (checked in the interface messages on 4 December 2026): "Insert: X"
  or "Edit: X" for one template, "Template content" for multi-template
  content (several templates and wikitext in one transclusion). Then the
  notice "You are currently editing a template and one or more pieces of
  connected content (wikitext and/or additional templates)."
- Without a description: "The "X" template doesn't yet have a description,
  but there might be some information on the template's page." Without
  TemplateData, also a warning that its parameters "have been autogenerated"
  (`notemplatedata` in the TemplateData API with `includeMissingTitles`).
- Inserting with an empty required field asks "Are you sure you want to
  continue without filling the X field?" with "Go back" and "Continue
  anyway".
- Multi-template content: the options sidebar lists every template and every
  wikitext part between them, a line break included.
- **Test template changes with other kinds of templates too**, not only
  references: a template with bad or no TemplateData, a complicated one (many
  parameters), and multi-template content. `citoid-pdf-flow` opens any
  template in its form (design panel → Template, or `?tpl=BS4&tpl-wiki=de`).
- Context popups (such as "Add a citation") never flip above the cursor; the
  page scrolls so they fit. They stay inside the editing surface (on Vector
  2022 with 3px padding).

## 3. Who sees what

- **Keep ProtoWiki's defaults** for which user types see a feature, unless the
  prototype is about changing that. Example: Suggestion Mode stays available
  to all user types.
- **Experienced editors:** the team avoids adding friction to existing flows
  for experienced editors. A proposal that might add some gets a setting to
  switch it off for experienced editors, so tests can compare both.

## 4. Team controls

- **One switch per design change.** A prototype that combines several design
  changes lets the team switch each one on or off on its own, with versions
  where useful. Each change says what Wikipedia does today (usually "off",
  but not always), and a "Like Wikipedia today" button sets every switch to
  that. Check "today" in the real code, not from memory (see below).
- **Design panel:** these switches, the versions and the copy fields go in a
  "Design changes" panel built in the prototype's folder. On wide windows it
  docks on the right and the page uses the rest of the window; on phones it
  starts as a button. The changes are a numbered list; each row opens and
  closes on its own, whether the change is on or off (choosing a version
  switches it on, so what you pick is what you see), and has an eye button
  that takes the page to where the change shows (the same as a link with
  `show=<change>`). Whole set-ups can be saved under a name in the browser.
- **Articles:** a prototype keeps article changes on its own page, so the
  panel stays: the header search opens articles there
  (`provideChromeSearchHandlers`), and the panel can open any article or go
  back to the fixed test excerpt. Links and saved set-ups keep the article. Example:
  `src/prototypes/citoid-pdf-flow/DesignPanel.vue` and `state.ts` (it can move
  to shared WMDE tooling once a second prototype needs it). Other team
  settings can stay in ProtoWiki's settings menu.
- **Sharing a version:** settings are saved per person. To share a set-up,
  put it in the link (the panel's "Copy link" writes every switch, version and
  custom copy into query parameters), or add a team version to the
  prototype's code through a pull request.
- **Test links:** links for test participants leave the design panel and the
  settings menu out.
- **Variants in tests:** user tests run on the participant's own device while
  they share their screen. Give every variant its own link and send the next
  link between tasks; there's no live control of a participant's page. Only
  when that fails does the facilitator run the prototype on their own device
  and share it.

## 5. Process

- **One branch and pull request per change.** The pull request's preview link
  (with a QR code for phones) is where designers review.
- **Check before review:** desktop, mobile (`?skin=mobile`) and dark mode.
- **A person merges.** Gallery titles and descriptions are written by the
  designer, never generated (ProtoWiki's rule, see
  `protowiki-create-prototype`).
- **Copy** follows the Codex style guide (`codex-style-guide`).

## Shared-code changes in this copy

| Change | Why | Upstream |
| --- | --- | --- |
| `AGENTS.md`: "WMDE copy" section pointing to this skill | So every agent reads these rules | Not for upstream (WMDE-specific) |
| Visual Editor: the toolbar's Cite button (and Cite in the mobile "+" menu) opens "Add a citation" at the cursor, remembering the cursor when focus moves to the toolbar (`VeToolbar.vue`, `VeEditor.vue`) | Fix: it did nothing, then opened at the start of the article; in VE it opens Citoid where the cursor is | To offer |
| Citoid looks like VE's inspector: close button on the left, centred bold title, Insert filling a head of about 43px with no gap above the framed tabs; an arrow open towards the popup; regular-weight label in the small text size; the field joined to "Create" and focused on open (`CitoidDialog.vue`) | Fix: it looked unlike VE | To offer |
| Context popups (Citoid, reference context) are placed like VE's: centred under the cursor or reference, kept inside the text column (about 20px past it) with the arrow staying on the anchor, never flipped above; the page scrolls so the whole popup is visible (new `useContextPopupPosition.ts`, `CitoidDialog.vue`, `VeEditor.vue`) | Fix: Codex flipped them above and kept them only inside the window | To offer |
| Visual Editor: references are numbered in order of first appearance (re-used ones keep their number) and the reference list follows: new references get an entry, deleted ones leave it, edits update it; the Re-use tab shows the current numbers (new `engine/references.ts`, `engine/actions.ts`, `VeEditor.vue`) | Fix: a new reference took the next free number and didn't appear in the list | To offer |
| Visual Editor: inserted citations keep their template and values (`data-ve-citation`); clicking a reference shows its context popup with "Edit", which opens a citation form with "Apply changes" (`engine/actions.ts`, `VeEditor.vue`, new `ReferenceFormDialog.vue`) | Fix: inserted references couldn't be edited | To offer |
| Citoid: VE's pending look while looking up (moving stripes on the head and field) instead of a progress bar, and a `[…]` placeholder at the cursor while "Add a citation" is open (`CitoidDialog.vue`, `VeEditor.vue`) | Fix: matches what VE shows | To offer |
| Citation previews (Citoid result, reference context popup) use the article's `mw-parser-output` styles, so links to PDFs get their icon (`CitoidDialog.vue`, `VeEditor.vue`) | Fix: the PDF icon was missing | To offer |
| Extension points for prototypes: `provideVeExtensions` with `citoidPdfSupport`, `citoidLookup`, `citoidResultFooter` and `referenceForm` (new `engine/extensions.ts`, `CitoidDialog.vue`, `VeEditor.vue`, `engine/citoid.ts`) | Generic hooks, so proposals stay in their folder (`citoidLookup` lets a prototype answer demo links when Citoid is down) | To offer |
| "Add a citation" → Manual → a citation tool (Website, Book, …) opens the citation form for that template, empty; cancelling it leaves "Add a citation", inserting puts the reference at the cursor (`CitoidDialog.vue`, `VeEditor.vue`) | Fix: in VE these open the template's citation dialog; ProtoWiki showed a small form inside the popup | To offer |
| `ArticleLive`: `html` prop to show fixed article HTML instead of fetching it | Generic hook for fixed test data | To offer |

## Decision log

Newest first.

| Date | Decision |
| --- | --- |
| 2026-12-01 | How hidden descriptions open is set in one place for the template and the fields ("One way to show hidden descriptions"); "Hide template description" is only on or off, "Collapse descriptions" only sets the number of lines. Secondary controls such as "Show description" use quiet buttons, not progressive (blue) links. |
| 2026-12-01 | A demo PDF link (and "demo.pdf") always gives Citoid's PDF result without asking Citoid; the eye buttons use it. Manual citation tools open the citation form, as in VE. |
| 2026-12-01 | Every design change gets a "Show" (eye) button that takes the page to where it shows, and links can open there (`show=`). Hidden descriptions get one shared way to open (an (i) button, a text link with editable words, a popover, "More", or clicking the text) for the template and the fields; opening a field's description on focus is a change of its own. Set-ups can be saved under a name. |
| 2026-11-30 | The reference form also gets a switchable reference preview (bottom of the options panel or of the form), rendered by the wiki with the citation template's own styles, so its error messages show as readers will see them. Collapsed descriptions get calmer button styles and open while their field is focused. |
| 2026-11-30 | The reference form's proposals are separate switches: options panel side, hiding unused options, marking required fields ("(required)", or the Codex "(optional)"), descriptions below fields, hiding the template description, collapsing descriptions after 0–4 lines, the search field. |
| 2026-11-30 | Each design change in a prototype gets its own on/off switch and versions in a "Design changes" panel; the panel's link carries the whole set-up. |
| 2026-11-30 | User tests switch variants by sending one link per variant; no live control of the participant's page. |
| 2026-11-30 | Team controls live in the settings menu; shared versions travel in links or a variants file. (Design changes later moved to their own panel, see above.) |
| 2026-11-30 | Proposals that might add friction for experienced editors get a setting to switch them off for that group. |
| 2026-11-30 | Suggestion Mode stays available to all user types, as in ProtoWiki. |
| 2026-11-30 | Use Citoid's real PDF support (`pdf-support=true`) instead of simulating PDF results. |
| 2026-11-30 | Prototype proposals live only in their folder; shared code only gets fixes that match today's Wikipedia, offered upstream. |
