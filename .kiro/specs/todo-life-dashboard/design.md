# Design Document: To-Do Life Dashboard

## Overview

The To-Do Life Dashboard is a zero-dependency, single-page web application delivered as three static files (one HTML, one CSS, one JavaScript). It runs entirely in the browser — no build step, no server, no npm. All persistent state is stored in `localStorage` using a small set of keyed entries, and the UI is re-rendered synchronously after every user action.

The design follows a simple **Model → View** pattern:
- **Model** — a set of pure functions that read/write the `localStorage` keys and return plain JavaScript objects.
- **View** — a set of render functions that read the current model state and rewrite the relevant DOM subtree.
- **Controller** — event listeners attached at startup that call model functions, then trigger the appropriate render function.

There is no reactive framework, no virtual DOM, and no module bundler. Everything runs in the browser's native ES6+ environment, which is supported without polyfills by the latest stable releases of Chrome, Firefox, Edge, and Safari.

---

## Architecture

```
index.html
│
├── css/style.css          ← All visual styling, CSS custom properties for themes
│
└── js/app.js              ← All application logic
    │
    ├── Constants           ← Storage keys, default values, validation limits
    ├── Storage Module      ← Thin wrappers around localStorage (get/set/remove)
    ├── Model Functions     ← Pure data helpers (create task, validate URL, sort tasks, …)
    ├── Render Functions    ← DOM writers (renderGreeting, renderTasks, renderLinks, …)
    ├── Timer Module        ← setInterval management, button state transitions
    └── Init / Event Setup  ← DOMContentLoaded wiring
```

### Data flow

```
User action (click / keypress)
        │
        ▼
Event listener (in app.js)
        │
        ├── calls Model function  →  reads / writes localStorage
        │
        └── calls Render function →  rewrites DOM subtree
```

No two render functions share state — each one reads from `localStorage` (or a passed argument) and writes to its own DOM region. This keeps updates local and avoids full-page re-renders.

### Timer lifecycle

```
IDLE  ──(Start)──►  RUNNING
                        │
               (Stop)   │   (00:00 reached)
                  ▼     ▼
               PAUSED  COMPLETED
                  │
              (Reset)
                  │
                  ▼
                IDLE
```

---

## Components and Interfaces

### 1. Storage Module (`storage.*`)

```js
storage.get(key)          // JSON.parse(localStorage.getItem(key)) or null
storage.set(key, value)   // localStorage.setItem(key, JSON.stringify(value))
storage.remove(key)       // localStorage.removeItem(key)
storage.available()       // returns boolean — checks quota / private-mode availability
```

All model functions go through this module so that `localStorage` failures are caught in one place.

### 2. Greeting Component

**DOM target:** `#greeting` section

**Public interface:**
```js
greeting.render()   // reads clock + localStorage, rewrites #greeting innerHTML
greeting.start()    // sets up a 60-second setInterval that calls render()
```

**Logic:**
- Reads `new Date()` on each call.
- Formats time as `HH:MM` using `Date#toLocaleTimeString`.
- Formats date using `Date#toLocaleDateString` with `{ weekday:'long', year:'numeric', month:'long', day:'numeric' }`.
- Maps local hour to salutation string via a lookup table.
- Appends `, <name>` when `dashboard_userName` key is present and non-empty.

### 3. Custom Name Component

**DOM target:** `#name-form` + `#greeting`

**Public interface:**
```js
name.load()    // pre-populates input from localStorage on page load
name.save(raw) // trims, validates, writes to localStorage, triggers greeting.render()
```

### 4. Timer Component

**DOM target:** `#timer` section

**Public interface:**
```js
timer.init()     // reads saved duration, sets initial display
timer.start()    // setInterval(tick, 1000), updates button states
timer.stop()     // clearInterval, updates button states
timer.reset()    // clearInterval, restores to configured duration
```

**Internal state (module-scoped variables):**
- `remaining` — seconds left (integer)
- `intervalId` — handle returned by `setInterval`
- `configuredSeconds` — current Pomodoro duration in seconds

### 5. Pomodoro Duration Component

**DOM target:** `#pomo-form`

**Public interface:**
```js
pomoDuration.load()       // reads from localStorage, populates input
pomoDuration.save(raw)    // validates 1–99, writes to localStorage, calls timer.reset()
```

### 6. To-Do List Component

**DOM target:** `#todo-section`

**Public interface:**
```js
todo.load()                    // reads tasks array from localStorage
todo.save(tasks)               // writes tasks array to localStorage
todo.render(tasks, sortOrder)  // rewrites #task-list DOM
todo.addTask(title)            // creates task object, prepends, saves, renders
todo.editTask(id, newTitle)    // updates title, saves, renders
todo.toggleComplete(id)        // flips completion flag, saves, renders
todo.deleteTask(id)            // removes by id, saves, renders
todo.sort(tasks, order)        // pure function — returns new sorted array
```

**Task object shape:** see Data Models section.

### 7. Quick Links Component

**DOM target:** `#links-section`

**Public interface:**
```js
links.load()              // reads links array from localStorage
links.save(links)         // writes links array to localStorage
links.render(links)       // rewrites #links-list DOM
links.addLink(label, url) // validates, creates object, appends, saves, renders
links.deleteLink(id)      // removes by id, saves, renders
```

### 8. Theme Component

**DOM target:** `<html>` element's `data-theme` attribute + `#theme-toggle`

**Public interface:**
```js
theme.load()     // reads from localStorage, applies data-theme attribute
theme.toggle()   // flips theme, writes to localStorage, updates toggle icon
```

CSS uses `:root[data-theme="dark"] { … }` overrides — no class toggling needed.

---

## Data Models

All data is stored in `localStorage` as JSON strings. The keys and shapes are:

### `dashboard_userName` — `string`
A plain trimmed string (max 50 chars). Absent key means "no name set".

### `dashboard_pomoDuration` — `number`
Integer 1–99 (minutes). Default: `25`.

### `dashboard_sortOrder` — `string`
One of `"date"` | `"alpha"` | `"status"`. Default: `"date"`.

### `dashboard_theme` — `string`
One of `"light"` | `"dark"`. Default: `"light"`.

### `dashboard_tasks` — `Task[]`
```ts
interface Task {
  id: string;          // UUID v4 (crypto.randomUUID())
  title: string;       // trimmed, 1–200 chars
  completed: boolean;  // false on creation
  createdAt: string;   // ISO 8601 timestamp (new Date().toISOString())
}
```

### `dashboard_links` — `QuickLink[]`
```ts
interface QuickLink {
  id: string;    // UUID v4
  label: string; // trimmed, 1–50 chars
  url: string;   // validated WHATWG URL, http: or https: scheme only
}
```

### Validation Rules (enforced at model layer)

| Field | Rule |
|---|---|
| Task title (add) | 1–200 chars after trim; case-insensitive unique among incomplete tasks |
| Task title (edit) | 1–255 chars after trim; case-insensitive unique among other incomplete tasks |
| Pomodoro duration | Integer, 1–99 inclusive |
| Link label | 1–50 chars after trim |
| Link URL | Passes `new URL(raw)` without throw; scheme is `http:` or `https:` |
| User name | Max 50 chars; empty/whitespace clears the stored name |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Salutation completeness

*For any* local hour value in the range 0–23, the salutation lookup function SHALL return exactly one of the four defined strings ("Good Morning", "Good Afternoon", "Good Evening", "Good Night") and never return `undefined` or an empty string.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6**

---

### Property 2: Name persistence round-trip

*For any* non-empty trimmed name string, calling `name.save(raw)` followed by a fresh `greeting.render()` SHALL produce a greeting string that contains the trimmed name; and after a page reload that reads `dashboard_userName` from localStorage, the input field SHALL display the same trimmed name.

**Validates: Requirements 2.2, 2.4, 2.5**

---

### Property 3: Timer countdown monotone decrease

*For any* initial Pomodoro duration in seconds `N > 0`, after starting the timer and allowing `k` ticks (1 ≤ k ≤ N), the displayed remaining time SHALL equal `N - k` seconds, and the displayed value SHALL be strictly decreasing on each tick.

**Validates: Requirements 3.2, 3.3**

---

### Property 4: Pomodoro duration persistence round-trip

*For any* integer `d` in [1, 99], saving `d` via `pomoDuration.save(d)` SHALL write `d` to localStorage, and reading it back (simulating a page reload) SHALL initialize the timer display to `d` minutes and `00` seconds.

**Validates: Requirements 4.2, 4.4**

---

### Property 5: Pomodoro duration validation rejects out-of-range values

*For any* value that is not a whole number or is outside the range [1, 99] (e.g., `0`, `100`, `1.5`, `"abc"`, `null`), calling `pomoDuration.save(bad)` SHALL not modify localStorage and SHALL return a validation error.

**Validates: Requirements 4.3**

---

### Property 6: Task addition round-trip

*For any* valid (non-empty, non-duplicate) task title, calling `todo.addTask(title)` SHALL persist a Task object with the trimmed title to localStorage, and a subsequent `todo.load()` SHALL return an array that contains that Task with `completed: false`.

**Validates: Requirements 5.2, 5.5, 11.1**

---

### Property 7: Whitespace and empty task titles are rejected

*For any* string composed entirely of whitespace characters (including the empty string), calling `todo.addTask(title)` SHALL not modify the tasks array in localStorage and SHALL return a validation error.

**Validates: Requirements 5.4**

---

### Property 8: Duplicate task detection is case-insensitive

*For any* existing incomplete task with title `T`, calling `todo.addTask(T2)` where `T2.trim().toLowerCase() === T.trim().toLowerCase()` SHALL not create a new task and SHALL return a duplicate-warning error.

**Validates: Requirements 5.3**

---

### Property 9: Task completion toggle round-trip

*For any* task in localStorage, toggling its completion status twice (complete then incomplete) SHALL return the task to its original `completed: false` state, leaving all other task fields unchanged.

**Validates: Requirements 7.2, 7.3**

---

### Property 10: Sort order does not mutate stored data

*For any* tasks array and any sort order in `{"date", "alpha", "status"}`, calling `todo.sort(tasks, order)` SHALL return a new array containing exactly the same Task objects (by identity), and SHALL not modify the original array or the tasks stored in localStorage.

**Validates: Requirements 8.2**

---

### Property 11: Sort correctness — all three orders

*For any* non-empty tasks array, `todo.sort(tasks, "date")` SHALL produce an array ordered by `createdAt` ascending; `todo.sort(tasks, "alpha")` SHALL produce an array ordered by case-insensitive `title`; and `todo.sort(tasks, "status")` SHALL produce an array where all incomplete tasks precede all complete tasks, with ties broken by `createdAt` ascending.

**Validates: Requirements 8.1**

---

### Property 12: Quick Link URL validation

*For any* string that passes `new URL(raw)` without throwing and whose scheme is `http:` or `https:`, `links.addLink(label, raw)` SHALL succeed; *for any* string that either throws from `new URL(raw)` or has a scheme other than `http:` or `https:`, the function SHALL return a validation error and not modify localStorage.

**Validates: Requirements 9.2, 9.3**

---

### Property 13: Theme persistence round-trip

*For any* theme value in `{"light", "dark"}`, calling `theme.toggle()` to reach that value SHALL write it to localStorage under `dashboard_theme`, and a subsequent page load SHALL apply that theme's CSS custom properties to the `<html>` element before any user interaction.

**Validates: Requirements 10.2, 10.3, 10.4**

---

### Property 14: localStorage corruption is isolated per key

*For any* set of localStorage keys where exactly one key contains unparseable JSON, `storage.get(corruptKey)` SHALL return `null` (triggering the default for that key), while all other keys SHALL continue to load their stored values correctly — i.e., corruption in one key SHALL NOT affect the restoration of any other key.

**Validates: Requirements 11.3**

---

## Error Handling

| Failure scenario | Handling |
|---|---|
| `localStorage` unavailable on load | Show a non-blocking banner once; keep all features functional in-memory for the session. |
| `localStorage` write fails (quota) | Catch the `DOMException`, display a brief inline error near the affected widget; do not mutate in-memory state. |
| Corrupt JSON in a localStorage key | `storage.get()` returns `null`; callers apply the documented default and show a non-blocking warning. |
| Timer `setInterval` overlap | `timer.start()` guards against double-starting by checking `intervalId !== null` before calling `setInterval`. |
| `crypto.randomUUID` unavailable | Fallback: `Math.random().toString(36).slice(2) + Date.now().toString(36)` — sufficient for client-only IDs. |
| Invalid Pomodoro save | Inline error adjacent to the input; input reverts to last valid value (or 25). |
| Invalid task title (empty / duplicate) | Inline message below the input; no task created. |
| Invalid quick-link fields | Inline message identifying which field(s) failed; no link created. |
| Edit conflict on save | Inline message inside the edit field; edit field remains open. |
| Delete confirmation cancelled | No action taken; UI unchanged. |

---

## Testing Strategy

### PBT Applicability Assessment

This feature is a pure client-side application composed largely of data transformation functions (sorting, validation, serialization) and DOM rendering. The model layer (task creation/validation, URL validation, sort logic, salutation mapping, localStorage round-trips) is made of pure or near-pure functions — ideal candidates for property-based testing. The rendering and UI-interaction layers are tested with targeted example-based tests.

### Property-Based Testing

**Library:** [fast-check](https://github.com/dubzzz/fast-check) (JavaScript / browser-compatible)

**Configuration:** Each property test runs a minimum of **100 iterations**.

**Tag format:** `// Feature: todo-life-dashboard, Property <N>: <property_text>`

Each of the 14 Correctness Properties above is implemented as a single `fc.property(…)` test. Generators used:

| Generator | Produces |
|---|---|
| `fc.integer({min:0, max:23})` | Hour values for salutation coverage |
| `fc.string({minLength:1, maxLength:50})` | User name strings |
| `fc.integer({min:1, max:99})` | Valid Pomodoro durations |
| `fc.oneof(fc.constant(0), fc.integer({min:100}), fc.float(), fc.string())` | Invalid duration values |
| `fc.string({minLength:1, maxLength:200})` | Task title candidates |
| `fc.array(taskArbitrary)` | Variable-length task arrays |
| `fc.constantFrom("date","alpha","status")` | Sort order values |
| `fc.webUrl()` | Valid URLs (http/https) |
| `fc.string()` | Arbitrary strings for URL rejection |

### Unit / Example-Based Tests

- **Greeting rendering** — test each salutation boundary (hours 4/5, 11/12, 17/18, 20/21, 23/0).
- **Timer button states** — assert `disabled` attributes in IDLE, RUNNING, PAUSED states.
- **Timer completion** — mock `setInterval`; verify audio signal and notification are triggered at 0.
- **Task list rendering** — verify DOM output for empty list, single task, mixed complete/incomplete list.
- **Delete confirmation flow** — simulate confirm dialog accept and cancel paths.
- **Edit cancel** — verify title is unchanged after Escape/Cancel.
- **Quick Link rendering** — verify `target="_blank" rel="noopener noreferrer"` on anchor elements.
- **Theme toggle icon** — verify sun/moon icon swap on toggle.
- **localStorage unavailable** — mock `localStorage` to throw; verify banner appears once.

### Integration / Smoke Tests

- **End-to-end page load** — open `index.html` in a headless browser; assert no console errors, Time to Interactive ≤ 3 s.
- **Cross-session persistence** — add tasks and links, simulate page reload, assert data is restored.
- **Theme persistence across reload** — save dark theme, reload, assert `data-theme="dark"` is set on `<html>` before first paint.
