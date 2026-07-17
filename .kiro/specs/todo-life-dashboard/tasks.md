# Implementation Plan: To-Do Life Dashboard

## Overview

Implement a zero-dependency, single-page web application delivered as three static files (`index.html`, `css/style.css`, `js/app.js`). All logic lives in the browser using ES6+, with `localStorage` for persistence and a simple Model → View → Controller pattern. Tasks are ordered so each step builds on the previous, ending with full integration.

---

## Tasks

- [x] 1. Scaffold project structure and static files
  - Create `index.html` at the project root with semantic HTML sections: `#greeting`, `#name-form`, `#timer`, `#pomo-form`, `#todo-section`, `#links-section`, and a theme toggle button.
  - Create `css/style.css` with CSS custom properties for light/dark themes, base layout, and all widget skeletons.
  - Create `js/app.js` with module scaffolding: named `const` blocks for Constants, Storage, Greeting, Name, Timer, PomoDuration, Todo, Links, Theme — all stubbed with empty functions.
  - Define all `localStorage` keys as constants: `dashboard_userName`, `dashboard_pomoDuration`, `dashboard_sortOrder`, `dashboard_theme`, `dashboard_tasks`, `dashboard_links`.
  - Define default values as constants: `DEFAULT_POMO = 25`, `DEFAULT_SORT = "date"`, `DEFAULT_THEME = "light"`.
  - _Requirements: 12.2, 12.3_

- [x] 2. Implement Storage module and localStorage availability check
  - [x] 2.1 Implement `storage.get(key)`, `storage.set(key, value)`, `storage.remove(key)`, and `storage.available()`.
    - `get` wraps `JSON.parse(localStorage.getItem(key))` and returns `null` on any error.
    - `set` wraps `JSON.stringify` + `localStorage.setItem`, catching `DOMException` (quota) and rethrowing a typed error.
    - `available()` performs a write/read/delete test and returns a boolean.
    - _Requirements: 11.1, 11.2, 11.3, 11.4_


- [x] 3. Implement Theme component
  - [x] 3.1 Implement `theme.load()` and `theme.toggle()`.
    - `load()` reads `dashboard_theme`; applies `data-theme` attribute to `<html>`; defaults to `"light"` if absent or invalid.
    - `toggle()` flips between `"light"` and `"dark"`, writes to localStorage, updates the toggle button icon (sun ↔ moon), handles localStorage write failure gracefully.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_


- [x] 4. Implement Greeting component
  - [x] 4.1 Implement salutation lookup table and `greeting.render()`.
    - Define hour-to-salutation mapping: `[0,4]` → "Good Night", `[5,11]` → "Good Morning", `[12,17]` → "Good Afternoon", `[18,20]` → "Good Evening", `[21,23]` → "Good Night".
    - `render()` reads `new Date()`, formats HH:MM via `toLocaleTimeString`, formats date via `toLocaleDateString`, appends `, <name>` if `dashboard_userName` is set and non-empty, writes to `#greeting`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_

  - [x] 4.2 Implement `greeting.start()` (60-second interval).
    - Calls `greeting.render()` immediately, then sets a 60-second `setInterval` to call `render()` again; re-evaluates salutation on each tick.
    - _Requirements: 1.1, 1.9_


- [x] 5. Implement Custom Name component
  - [-] 5.1 Implement `name.load()` and `name.save(raw)`.
    - `load()` pre-populates the name input from `dashboard_userName` on page load; leaves empty if key absent.
    - `save(raw)` trims input; if non-empty (≤ 50 chars), writes to `dashboard_userName` and calls `greeting.render()`; if empty/whitespace-only, removes the key, clears the input, and calls `greeting.render()`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_


- [x] 6. Implement Pomodoro Duration component
  - [-] 6.1 Implement `pomoDuration.load()` and `pomoDuration.save(raw)`.
    - `load()` reads `dashboard_pomoDuration`; validates integer 1–99; defaults to 25 if absent or invalid; populates the duration input field.
    - `save(raw)` parses integer, validates 1–99, writes to `dashboard_pomoDuration`, calls `timer.reset()`; on failure, shows inline error and reverts input to last valid value (or 25).
    - _Requirements: 4.1, 4.2, 4.3, 4.4_


- [ ] 7. Implement Focus Timer component
  - [ ] 7.1 Implement `timer.init()`, `timer.start()`, `timer.stop()`, and `timer.reset()` with button state management.
    - `init()` reads configured duration, sets the MM:SS display, enables Start, disables Stop.
    - `start()` guards against double-start (`intervalId !== null`), calls `setInterval(tick, 1000)`, sets Start disabled / Stop enabled.
    - `tick()` decrements `remaining`; updates display; when `remaining === 0`, calls `timer._complete()`.
    - `stop()` calls `clearInterval`, retains display, sets Start enabled / Stop disabled.
    - `reset()` calls `clearInterval`, restores `remaining` to `configuredSeconds`, updates display, sets Start enabled / Stop disabled.
    - `_complete()` clears interval, plays Web Audio API beep (fallback: `<audio>` element), shows visual notification banner/modal.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_


- [ ] 8. Checkpoint — Core widgets functional
  - Ensure all tests pass, ask the user if questions arise.
  - Verify greeting updates, name saves, theme toggles, duration saves, and timer starts/stops/resets all work end-to-end in the browser.

- [ ] 9. Implement To-Do List — data model and add/load
  - [ ] 9.1 Implement `todo.load()`, `todo.save(tasks)`, and `todo.addTask(title)`.
    - `load()` reads `dashboard_tasks` from localStorage; returns `[]` if absent or corrupt; logs a non-blocking warning on corrupt data.
    - `save(tasks)` writes the array to `dashboard_tasks`; catches quota errors.
    - `addTask(title)` trims title; validates 1–200 chars and non-duplicate (case-insensitive against incomplete tasks); creates a `Task` object with `crypto.randomUUID()` (fallback: `Math.random` + `Date.now`), `completed: false`, and `new Date().toISOString()`; prepends to array; saves; renders.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 11.1_

- [ ] 10. Implement To-Do List — render, sort, complete, delete, and edit
  - [ ] 10.1 Implement `todo.sort(tasks, order)` as a pure function.
    - `"date"` → sort by `createdAt` ascending.
    - `"alpha"` → sort by case-insensitive `title`.
    - `"status"` → incomplete first, ties broken by `createdAt` ascending.
    - Returns a new array; does not mutate the input array or localStorage.
    - _Requirements: 8.1, 8.2_


  - [ ] 10.4 Implement `todo.render(tasks, sortOrder)`.
    - Rewrites `#task-list` DOM from the sorted task array.
    - Each row: checkbox, title span, Edit button, Delete button.
    - Completed tasks: strikethrough text decoration + `opacity ≤ 0.5`.
    - Empty list: displays a placeholder message.
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [ ] 10.5 Implement `todo.toggleComplete(id)`, `todo.deleteTask(id)`, and confirmation prompt for delete.
    - `toggleComplete(id)` flips `completed`; saves; re-renders (re-sorts if Sort_Order is "status").
    - `deleteTask(id)` shows `confirm()`; on confirm, removes from array, saves, re-renders.
    - Both catch localStorage errors and display visible error messages without mutating state.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_


  - [ ] 10.7 Implement `todo.editTask(id, newTitle)` with inline edit UI.
    - On Edit click: replace title span with pre-populated text input, swap Edit/Delete buttons for Save/Cancel.
    - On Save (Enter or button click): validate 1–255 chars, non-duplicate against other incomplete tasks; on success, update localStorage and re-render; on failure, show inline error and keep edit field open.
    - On Cancel (Escape or button click): discard changes, restore original row.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_

  - [ ] 10.8 Implement sort control and `todo.load()` / sort-order persistence.
    - Render a `<select>` (or equivalent) with options "Date Added", "A–Z", "Status".
    - On change: save `dashboard_sortOrder` to localStorage, re-render task list in new order.
    - On load: read `dashboard_sortOrder`; validate against the three allowed values; default to `"date"`.
    - _Requirements: 8.1, 8.2, 8.3, 8.4_


- [ ] 11. Checkpoint — To-Do list fully functional
  - Ensure all tests pass, ask the user if questions arise.
  - Manually verify add, edit, delete, complete/incomplete toggle, and all three sort orders in the browser.

- [ ] 12. Implement Quick Links component
  - [ ] 12.1 Implement `links.load()`, `links.save(links)`, `links.addLink(label, url)`, and `links.deleteLink(id)`.
    - `load()` reads `dashboard_links`; returns `[]` if absent or corrupt.
    - `addLink(label, url)` trims label (1–50 chars); validates URL with `new URL(raw)` and `http:`/`https:` scheme check; creates `QuickLink` object with UUID; appends; saves; renders. Returns a typed validation error on any failure without modifying localStorage.
    - `deleteLink(id)` shows `confirm()`; on confirm, removes from array, saves, re-renders.
    - _Requirements: 9.1, 9.2, 9.3, 9.5, 9.6, 9.7_

  - [ ] 12.2 Implement `links.render(links)`.
    - Rewrites `#links-list` DOM.
    - Each item: labeled button (`target="_blank" rel="noopener noreferrer"`) + Delete button.
    - _Requirements: 9.4, 9.5_



- [ ] 13. Wire all components in `DOMContentLoaded` init
  - [ ] 13.1 Implement the `init()` function called on `DOMContentLoaded`.
    - Call `storage.available()` — if false, render the non-blocking localStorage warning banner once.
    - Call `theme.load()`, `name.load()`, `pomoDuration.load()`, `timer.init()`, `greeting.render()`, `greeting.start()`.
    - Load and render tasks: `todo.render(todo.sort(todo.load(), sortOrder), sortOrder)`.
    - Load and render links: `links.render(links.load())`.
    - Attach all event listeners: name form submit, pomo form submit, timer Start/Stop/Reset buttons, sort control change, task add form submit, task list delegation (edit, save, cancel, toggle, delete), links form submit, links list delegation (delete), theme toggle.
    - Clear task input validation messages on task input `input` event.
    - _Requirements: 1.1, 2.4, 3.1, 3.9, 4.4, 5.6, 8.3, 9.7, 10.4, 11.2, 12.1_


- [ ] 14. Apply CSS theming and final visual polish
  - [ ] 14.1 Implement all CSS custom properties for light and dark themes in `style.css`.
    - Define `:root` variables for background, surface, text, border, accent colours.
    - Define `:root[data-theme="dark"]` overrides for all custom properties.
    - Style all widget regions, form inputs, buttons, task rows (including strikethrough/opacity), link buttons, and timer display.
    - Ensure the toggle button reflects active theme with sun/moon icon.
    - _Requirements: 10.1, 10.2, 10.5, 12.1_

  - [ ] 14.2 Ensure accessibility: contrast ratios, focus rings, and ARIA attributes.
    - Verify every interactive control has a visible focus ring.
    - Add `aria-label` or `aria-pressed` where needed (theme toggle, checkboxes, edit/delete buttons).
    - _Requirements: 12.1_

- [ ] 15. Final checkpoint — All tests pass, browser smoke test
  - Ensure all tests pass, ask the user if questions arise.
  - Open `index.html` in Chrome, Firefox, Edge, and Safari; confirm no console errors.
  - Verify Time to Interactive ≤ 3 s with empty localStorage.
  - Verify full cross-session persistence: add tasks + links, reload, assert data is restored.
  - Verify dark theme persistence: save dark, reload, assert `data-theme="dark"` is set before first interaction.
  - _Requirements: 12.1, 12.4, 11.1, 11.2_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements for traceability.
- Checkpoints at tasks 8, 11, and 15 ensure incremental validation.
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) with a minimum of 100 iterations each; tag format: `// Feature: todo-life-dashboard, Property <N>: <property_text>`.
- Unit tests cover rendering output, button states, confirmation dialogs, and edit/cancel flows.
- All three files must be the only HTML/CSS/JS loaded — no CDN scripts except fast-check in test environments.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1"] },
    { "id": 1, "tasks": ["2.2", "3.1", "9.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "4.1", "9.2", "9.3", "9.4"] },
    { "id": 3, "tasks": ["4.2", "4.3", "4.4", "10.1"] },
    { "id": 4, "tasks": ["5.1", "6.1", "10.2", "10.3", "10.4"] },
    { "id": 5, "tasks": ["5.2", "6.2", "6.3", "7.1", "10.5"] },
    { "id": 6, "tasks": ["7.2", "7.3", "10.6", "10.7"] },
    { "id": 7, "tasks": ["10.8", "10.9", "12.1"] },
    { "id": 8, "tasks": ["12.2", "12.3"] },
    { "id": 9, "tasks": ["12.4", "13.1"] },
    { "id": 10, "tasks": ["13.2", "14.1"] },
    { "id": 11, "tasks": ["14.2"] }
  ]
}
```
