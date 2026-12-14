# Panel

English | [简体中文](README.zh-CN.md)

Build home pages and dashboards in Obsidian from containers, layouts and widgets, saved as `.panel` files.

A panel is a tree of components: a container lays out its children, and each widget shows something from your vault (a calendar of daily notes, a chart of notes per month, a list of recent notes, a to-do list, a countdown, and so on). Panels are edited visually, but the file underneath is plain, readable JSON that you can diff and edit by hand.

Markdown nodes are rendered by Obsidian itself, so `[[links]]`, callouts, embeds, and code blocks from plugins such as Dataview or Tasks work inside a panel exactly as they do in a note.

> **Language note.** The interface follows Obsidian's own language setting. It is available in English and Simplified Chinese, and any other language falls back to English.

**Independent implementation.** Panel does not copy the source, styles, icons or branding of any commercial plugin, and does not reuse its name or file format. The `.panel` format is designed by this project.

---

## Installation

Panel is not yet listed in the Obsidian community plugin directory. Until it is, install it manually:

1. Download `main.js`, `manifest.json` and `styles.css` from the latest release, or download `panel-<version>.zip` and unzip it.
2. Put them in `<your vault>/.obsidian/plugins/panel/`.
3. In Obsidian, open **Settings → Community plugins**, reload the list, and enable **Panel**.

You can also install it with [BRAT](https://github.com/TfTHacker/obsidian42-brat) by adding `goodtome/obsidian-panel`.

Panel works on desktop and mobile. It requires Obsidian 1.7.2 or later.

### Companion plugins

Panel has no required dependencies. One plugin makes some features richer:

| Plugin | What it adds | Without it |
|---|---|---|
| [Templater](https://github.com/SilentVoid13/Templater) | Applies a template when the calendar, check-in, form or a "new note" button creates a note. | The note is created empty, and a notice explains why. |

**Settings → Panel → Recommended companion plugins** shows whether each companion is installed and enabled. Its button opens the plugin's page in the community plugin browser, where you can install or enable it. Panel never installs other plugins on its own.

An empty new note is also exactly what Templater's folder templates fill, so if your vault maps a folder to a template, notes created there get that template even when the component's own template field is left blank.

---

## Quick start

1. Click the **new panel** icon in the ribbon, or right-click a folder and choose **New panel here**.
2. Click **Edit** in the top-right corner of the panel.
3. Use the floating toolbar on the root container to add components, and the inspector on the right to configure them.
4. Click **Done** to leave edit mode. Changes are saved automatically.

If you would rather look before building, open **Settings → Panel** and click **Create a sample panel**. It opens a panel that uses a clock, a count, a countdown, a calendar, a chart, a heatmap and a to-do list.

---

## Ways to open a panel

| Entry point | Where |
|---|---|
| Ribbon icon | Creates a new panel in the folder set in settings. |
| Folder context menu | **New panel here**. |
| Code block | A `panel` code block in any note embeds a read-only panel. |
| Startup panel | Set in settings; shown automatically when Obsidian opens. |
| Commands | New panel, and toggle edit mode. Both can be bound to hotkeys. |

A code block can name the panel by path, by `[[link]]`, or by name alone:

````markdown
```panel
panels/home.panel
```
````

Embeds are read-only and follow the file on disk: edit the panel in its own tab and every note that embeds it updates. Links inside the panel resolve relative to the panel file, not the note embedding it, so a panel looks the same wherever it appears.

If you open a panel on startup, a tab that already shows it (Obsidian restores your last session) is revealed rather than opened a second time.

---

## Components

| Type | Name in the UI | What it does |
|---|---|---|
| `stack` | Container | The only container. Lays its children out as a column, a row, or pages. |
| `markdown` | Markdown | Markdown written in the panel or read from a note, rendered by Obsidian. |
| `card` | Card | A card with an icon or cover image, and an optional click action. |
| `clock` | Clock | An analog clock with a choice of dials. |
| `time` | Time | The current time and date, with optional lunar date and background image. |
| `dateProgress` | Progress | How far through a date range you are (this year by default), and the days left. |
| `count` | Count | The number of notes in a folder, under a tag, or in the whole vault. |
| `button` | Button | Runs a click action: open a note, run a command, set a property, or create a note. |
| `hero` | Banner | A banner with a picture and a heading. |
| `profile` | Profile | Avatar, name, description and a day count. |
| `chart` | Chart | Bar, column, line or pie chart of notes grouped by month, subfolder, tag or property. |
| `calendar` | Calendar | A month calendar that marks days with a daily note. Click an empty day to create one. |
| `countdown` | Countdown | Time left until a date, in days, hours or minutes. |
| `quote` | Quote | A paragraph picked from the notes in a folder. |
| `notes` | Note list | Notes from a folder or tag, as a gallery or a list. |
| `timeline` | Timeline | Notes on a vertical timeline. |
| `attachments` | Attachments | Images and other files from the vault or a folder, filtered by extension. |
| `reference` | Reference | Another panel, embedded read-only. |
| `checkin` | Check-in | Daily check-in items, stored as true/false properties in today's daily note. |
| `form` | Form | A small form that writes its fields into a note's properties, or into a new note. |
| `heatmap` | Heatmap | A heatmap of notes per day. |
| `todo` | To-do | Checkboxes from a note, with a box to add a new item under a chosen heading. |

Data components (count, chart, notes, timeline, heatmap and others) share one scoping rule, so two components pointed at the same folder always report the same numbers. A folder field may name several folders separated by commas, for example `Journal, Archive/Journal`, and they are read as one collection.

Every component is described once in a registry (`src/model/specs.ts`): its fields, defaults and inspector controls. Adding a component means adding a spec and a render function.

---

## File format

A `.panel` file is a nested tree, readable and hand-editable. There is no flat array of nodes joined by id references.

```json
{
  "format": "panel",
  "version": 1,
  "root": {
    "id": "n1",
    "type": "stack",
    "props": { "layout": "column", "gap": 12 },
    "children": [
      { "id": "n2", "type": "markdown", "props": { "source": "## Hello" } },
      { "id": "n3", "type": "clock", "props": { "dial": "roman" } }
    ]
  }
}
```

- `format` and `version` anchor future migrations (`src/format/migrate.ts`).
- `props` holds only the fields of that component type. Unknown fields are kept as they are. The one shared prop is `width`, the number of shares a node takes in its parent row (see below).
- Missing fields are filled from the registry's defaults when the panel is drawn, not written back. Saving writes only the keys you changed, so a hand-written file does not grow just because it was opened.
- An unknown `type` renders as a placeholder card instead of an error, so a file written by a newer version still opens in an older one.

Reading is forgiving (`src/format/io.ts`). A file fails to open only if it is not an object, has the wrong `format`, or has no `root`. Missing ids are added, duplicate ids are renumbered, broken children are dropped and listed as warnings in the panel, and non-object `props` are treated as empty. When a file truly cannot be parsed, the error page shows the raw text, so a typo from hand-editing is easy to find.

Saving goes through Obsidian's own `TextFileView`, with its usual debounce and an immediate save when the tab closes.

---

## Editor

Open a `.panel` and click **Edit** in the top-right corner.

- **Select** a component by clicking it. The inspector lists its fields.
- **Floating toolbar:** add a child (containers only), duplicate, move up, move down, delete. The add-child menu has a search box: type a name, type or description, press `Enter` to take the first match and `Esc` to close.
- **Drag and drop:** drop on the first or second half of a component to place before or after it; drop on an empty container to place inside it. A node cannot be dropped into itself or its own subtree.
- **Undo and redo:** the toolbar buttons, or `Ctrl/Cmd+Z` and `Ctrl/Cmd+Shift+Z`. A run of typing or a slider drag counts as one step.
- **Keyboard:** `Delete` or `Backspace` removes the selected component, `Ctrl/Cmd+Shift+D` duplicates it, `Esc` clears the selection. While focus is in an input, toggle or dropdown, these keys belong to that control.

### Width shares

Children of a row split its width by shares. Each child takes `width` shares, 1 by default, so three children with `width: 2`, `1` and `1` get half, a quarter and a quarter. Set it in the inspector. Children wrap to the next line when they would get narrower than their minimum width.

### Narrow screens and mobile

Layout adapts to the width of the panel itself (a CSS container query at 560px), not the window. A 400px split pane on desktop and a phone get the same layout.

- Rows become columns, except rows of counts, which stay side by side.
- The inspector moves below the panel instead of beside it.
- Toolbar buttons get larger, and the toolbar no longer depends on hover. On touch screens, tap a component to select it and use the toolbar to move it.

---

## Known limitations

- Date fields that cannot be read (for example `2026-13-01`) are treated as empty rather than shown as an error, so a typo shows up as a filter that has no effect.
- The calendar, check-in and form create notes by folder and file name pattern and hand templates to Templater. Panel does not evaluate templates itself. Templater expressions such as `tp.date.now()` mean the moment of creation, so a note created for a past day gets today's date unless the template uses the file name.
- The "set property" action writes one property per click, to Markdown notes only.
- Buttons store command ids, not names. If a plugin renames a command, the button shows a "command not found" notice and needs to be pointed at the new one.
- `notes`, `timeline` and `attachments` scan the vault each time they redraw, with no index or cache. This takes milliseconds for a vault of a few thousand notes. Their `limit` is capped at 100 to 200 items.
- `quote` shows single plain paragraphs only, and does not render Markdown inside them.
- `checkin` records today only. It does not track streaks.
- `reference` is read-only; edit the referenced panel in its own tab.
- The current page of a paged container is not saved in the file.

Not planned for the first release: pixel-grid layout, custom JavaScript components, and importing files from other dashboard plugins.

---

## Development

The source lives outside the vault, and the built files are copied into it.

```bash
npm install          # first time
npm run dev          # esbuild watch
npm run check        # tsc --noEmit
npm test             # node --test, unit tests for the pure model code
npm run build        # check + production build
npm run package      # production build + panel-<version>.zip
npm run sync         # copy main.js, manifest.json and styles.css into a vault
```

Tests run TypeScript directly with Node's built-in type stripping, so they need Node 23.6 or later. CI uses Node 24.

`npm run sync` copies the build into the folder named by `PANEL_VAULT_PLUGIN_DIR` and exits with an error if it is not set:

```bash
export PANEL_VAULT_PLUGIN_DIR=/path/to/vault/.obsidian/plugins/panel
npm run sync              # copy once
npm run sync -- --watch   # copy again on every rebuild
```

The files are copied rather than symlinked. `.obsidian/` is usually inside a sync service's scope, and a symlink pointing out of the vault risks the sync client walking into `node_modules`.

When you first drop the plugin folder into a running Obsidian, its plugin list is not refreshed automatically. Open **Settings → Community plugins** once to make Panel appear.

### Releasing

1. Bump the version in `package.json`, `manifest.json` and `versions.json`.
2. Commit, then tag the same version, for example `0.1.0` or `v0.1.0`.
3. Push the tag. The release workflow runs the checks and tests, builds the plugin, and attaches `main.js`, `manifest.json`, `styles.css` and `panel-<version>.zip` to the GitHub release.

### Layout of the source

```
src/
  main.ts          plugin entry: view, commands, ribbon, startup panel
  settingsTab.ts   settings page and companion plugin status
  commands.ts      command registry access (the one place with untyped app.commands)
  format/          reading, writing and migrating .panel files
  model/           pure logic: tree edits, dates, charts, calendar, lists; covered by tests
  nodes/           one render function per component
  editor/          selection, toolbar, inspector, pickers
  embed/           read-only panels in code blocks
  view/            the panel view, shell, canvas and vault change subscriptions
test/              node --test unit tests
```

---

## License

[Apache License 2.0](LICENSE)
