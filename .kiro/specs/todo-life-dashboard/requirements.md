# Requirements Document

## Introduction

The To Do List Life Dashboard is a standalone client-side web application built with HTML, CSS, and Vanilla JavaScript. It provides users with a personal productivity hub featuring a greeting widget, a Pomodoro-style focus timer, a task management list, quick-access web links, and light/dark theme support. All data is persisted using the browser's Local Storage API — no server or backend required.

## Glossary

- **Dashboard**: The single-page web application described in this document.
- **User**: The person interacting with the Dashboard in a modern web browser.
- **Task**: A to-do item with a title, completion status, and creation timestamp.
- **Timer**: The Pomodoro-style countdown component used for focus sessions.
- **Quick_Link**: A user-defined label/URL pair rendered as a clickable button.
- **Local_Storage**: The browser's `localStorage` Web API used for client-side persistence.
- **Theme**: The visual color scheme of the Dashboard, either Light or Dark.
- **Greeting**: The section displaying the current time, date, and a time-of-day salutation.
- **Sort_Order**: The ordering applied to the task list (e.g., by creation date, alphabetically, or by completion status).

---

## Requirements

### Requirement 1: Greeting Widget

**User Story:** As a User, I want to see the current time, date, and a personalized greeting, so that I have an at-a-glance sense of the time of day when I open the Dashboard.

#### Acceptance Criteria

1. THE Dashboard SHALL display the current time in HH:MM (24-hour) format, updated by re-reading the system clock every 60 seconds.
2. THE Dashboard SHALL display the current date in a human-readable format using the user's locale (e.g., "Monday, 13 July 2026").
3. WHEN the current local hour is in the range [5, 11] inclusive, THE Greeting SHALL display the salutation "Good Morning".
4. WHEN the current local hour is in the range [12, 17] inclusive, THE Greeting SHALL display the salutation "Good Afternoon".
5. WHEN the current local hour is in the range [18, 20] inclusive, THE Greeting SHALL display the salutation "Good Evening".
6. WHEN the current local hour is in the range [21, 23] or [0, 4] inclusive, THE Greeting SHALL display the salutation "Good Night".
7. WHERE a custom name has been saved in Local_Storage, THE Greeting SHALL append a comma and the saved name to the salutation (e.g., "Good Morning, Alex").
8. WHEN no custom name has been saved in Local_Storage, THE Greeting SHALL display the salutation without a name suffix.
9. WHEN the minute changes (every 60 seconds), THE Dashboard SHALL re-evaluate the time-of-day range and update the salutation if the hour has changed.

---

### Requirement 2: Custom Name

**User Story:** As a User, I want to set a custom name that appears in my greeting, so that the Dashboard feels personalized to me.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a text input field (maximum 50 characters) and a Save button for the User to enter and submit a custom name.
2. WHEN the User submits a non-empty name (after trimming leading and trailing whitespace), THE Dashboard SHALL save the trimmed name to Local_Storage under the key `dashboard_userName` and immediately update the Greeting to include the name.
3. WHEN the User submits an empty or whitespace-only name, THE Dashboard SHALL remove the `dashboard_userName` key from Local_Storage, clear the input field, and update the Greeting to display the salutation without a name suffix.
4. WHEN the Dashboard loads, IF the `dashboard_userName` key exists in Local_Storage, THE Dashboard SHALL pre-populate the name input field with the stored value; IF the key does not exist, THE Dashboard SHALL leave the input field empty.
5. THE Dashboard SHALL persist the custom name across page reloads using Local_Storage so that the saved name is visible in both the input field and the Greeting on next load.

---

### Requirement 3: Focus Timer

**User Story:** As a User, I want a countdown timer I can start, stop, and reset, so that I can use the Pomodoro technique to manage focus sessions.

#### Acceptance Criteria

1. THE Timer SHALL initialize with a duration equal to the configured Pomodoro duration (defaulting to 25 minutes / 1500 seconds if no custom duration is saved).
2. WHEN the User presses the Start button, THE Timer SHALL begin counting down in one-second intervals using `setInterval`.
3. WHILE the Timer is running, THE Timer SHALL update the displayed MM:SS value every second, where MM is zero-padded minutes and SS is zero-padded seconds.
4. WHEN the User presses the Stop button, THE Timer SHALL clear the interval, pause the countdown, and retain the remaining time in the display.
5. WHEN the User presses the Reset button, THE Timer SHALL clear the interval, stop the countdown, and restore the display to the currently configured Pomodoro duration.
6. WHEN the countdown reaches 00:00, THE Timer SHALL clear the interval, enter the stopped state, play an audible signal (Web Audio API beep or `<audio>` element), and display a visual notification (e.g., a banner or modal) informing the User that the session has ended.
7. WHILE the Timer is running, THE Dashboard SHALL set the Start button to `disabled` and the Stop button to `enabled`.
8. WHILE the Timer is stopped or paused, THE Dashboard SHALL set the Start button to `enabled` and the Stop button to `disabled`.
9. WHEN the Dashboard first loads (initial state), THE Dashboard SHALL set the Start button to `enabled` and the Stop button to `disabled`.

---

### Requirement 4: Configurable Pomodoro Duration

**User Story:** As a User, I want to change the Pomodoro timer duration, so that I can adapt focus sessions to my personal workflow.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a numeric input field and a Save button allowing the User to set a custom timer duration in whole minutes.
2. WHEN the User clicks the Save button and the entered value is a whole number between 1 and 99 inclusive, THE Dashboard SHALL store the value in Local_Storage under the key `dashboard_pomoDuration` and apply it as the Timer's starting duration.
3. IF the User clicks the Save button and the entered value is not a whole number or is outside the range 1–99, THEN THE Dashboard SHALL display an inline validation error adjacent to the input field and revert the input to the last valid saved duration; IF no prior valid duration exists, THE Dashboard SHALL revert to 25.
4. WHEN the Dashboard loads, THE Dashboard SHALL read `dashboard_pomoDuration` from Local_Storage and initialize the Timer with that value; IF the key is absent or its value is invalid, THE Dashboard SHALL default to 25 minutes.

---

### Requirement 5: To-Do List — Add Tasks

**User Story:** As a User, I want to add tasks to my to-do list, so that I can track what I need to accomplish.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a text input field and an Add button for creating new Tasks.
2. WHEN the User submits a non-empty task title (maximum 200 characters, after trimming leading and trailing whitespace), THE Dashboard SHALL create a new Task object containing: a UUID unique identifier, the trimmed title, a completion status of `false`, and an ISO 8601 creation timestamp.
3. WHEN the User submits a task title whose trimmed, lowercased value matches the trimmed, lowercased title of any existing incomplete Task, THE Dashboard SHALL display an inline duplicate-warning message below the input field and not create a new Task.
4. IF the User submits a task title that is empty or contains only whitespace, THEN THE Dashboard SHALL not create a new Task and SHALL display an inline validation message prompting the User to enter a title.
5. WHEN a new Task is created, THE Dashboard SHALL prepend it to the task array in Local_Storage and re-render the task list so the new task appears at the top of the list.
6. WHEN the User modifies the text in the task input field, THE Dashboard SHALL clear any previously displayed inline validation or duplicate-warning message.

---

### Requirement 6: To-Do List — Edit Tasks

**User Story:** As a User, I want to edit an existing task's title, so that I can correct or update what I wrote.

#### Acceptance Criteria

1. THE Dashboard SHALL display an Edit button for each Task row in the list.
2. WHEN the User clicks the Edit button for a Task, THE Dashboard SHALL replace the task title display with a text input field pre-populated with the current title, and SHALL display a Save button and a Cancel button in place of the Edit and Delete buttons; the User may confirm by pressing Enter or clicking Save, or cancel by pressing Escape or clicking Cancel.
3. WHEN the User confirms an edited title that is non-empty (1–255 characters after trimming) and whose trimmed, lowercased value does not match the trimmed, lowercased title of any other existing incomplete Task, THE Dashboard SHALL update the Task's title in Local_Storage and re-render the task row.
4. IF the User confirms an edited title that is empty or whitespace-only, THEN THE Dashboard SHALL display an inline validation message within the edit field and retain the edit field with the invalid input so the User can correct it.
5. IF the User confirms an edited title whose trimmed, lowercased value matches the trimmed, lowercased title of a different existing incomplete Task, THEN THE Dashboard SHALL display an inline duplicate-warning message within the edit field and retain the edit field with the conflicting input.
6. WHEN the User cancels an edit (via Escape or Cancel button), THE Dashboard SHALL discard all changes and restore the original task title display with the Edit and Delete buttons.
7. IF writing the updated Task to Local_Storage fails, THEN THE Dashboard SHALL display an inline error message and retain the original title in both the UI and Local_Storage.

---

### Requirement 7: To-Do List — Complete and Delete Tasks

**User Story:** As a User, I want to mark tasks as done and delete tasks I no longer need, so that I can keep my list current.

#### Acceptance Criteria

1. THE Dashboard SHALL display a checkbox control for each Task to mark it as complete or incomplete.
2. WHEN the User checks the completion checkbox for an incomplete Task, THE Dashboard SHALL update the Task's completion status to `true` in Local_Storage, apply strikethrough text decoration and reduced opacity (≤ 0.5) to the task title, and re-render if the active Sort_Order is "completion status".
3. WHEN the User unchecks the completion checkbox for a completed Task, THE Dashboard SHALL update the Task's completion status to `false` in Local_Storage, remove the strikethrough and reduced opacity, and re-render if the active Sort_Order is "completion status".
4. THE Dashboard SHALL display a Delete button for each Task.
5. WHEN the User activates the Delete button for a Task, THE Dashboard SHALL display a confirmation prompt; IF the User confirms, THE Dashboard SHALL remove the Task from Local_Storage and re-render the task list.
6. THE Dashboard SHALL persist all task completion and deletion changes to Local_Storage immediately upon the action.
7. IF a Local_Storage read or write operation fails during a completion toggle or deletion, THEN THE Dashboard SHALL display a visible error message and perform no data mutation.

---

### Requirement 8: To-Do List — Sort Tasks

**User Story:** As a User, I want to sort my task list, so that I can view tasks in a meaningful order.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a sort control offering exactly the following Sort_Orders: (a) "Date Added" — by creation timestamp ascending (oldest first), (b) "A–Z" — alphabetically by title, case-insensitive, (c) "Status" — incomplete tasks first, with ties within each group broken by creation timestamp ascending.
2. WHEN the User selects a Sort_Order, THE Dashboard SHALL re-render the task list in the chosen order without modifying the underlying task data in Local_Storage.
3. WHEN the Dashboard loads, IF a Sort_Order is stored in Local_Storage under `dashboard_sortOrder` and matches one of the three defined values, THE Dashboard SHALL restore that Sort_Order; IF the key is absent or its value is unrecognized, THE Dashboard SHALL default to "Date Added".
4. WHEN the User selects a Sort_Order, THE Dashboard SHALL save the selection to Local_Storage under `dashboard_sortOrder`.

---

### Requirement 9: Quick Links

**User Story:** As a User, I want to save and open favorite website links as buttons, so that I can access frequently visited sites quickly.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a form with a Label text input field (maximum 50 characters), a URL text input field (maximum 2048 characters), and an Add button for creating Quick_Links.
2. WHEN the User submits a non-empty label (after trimming) and a URL that is syntactically valid per the WHATWG URL Standard with an `http:` or `https:` scheme, THE Dashboard SHALL create a Quick_Link object with a UUID, the trimmed label, and the validated URL; save it to Local_Storage; and render it as a labeled button.
3. IF the User submits an empty label or a URL that fails WHATWG URL parsing or has a scheme other than `http:` or `https:`, THEN THE Dashboard SHALL display an inline validation message identifying which field(s) are invalid and not create the Quick_Link.
4. WHEN the User clicks a Quick_Link button, THE Dashboard SHALL open the associated URL in a new browser tab using `target="_blank" rel="noopener noreferrer"`.
5. THE Dashboard SHALL display a Delete button adjacent to each Quick_Link button.
6. WHEN the User activates the Delete button for a Quick_Link, THE Dashboard SHALL display a confirmation prompt; IF the User confirms, THE Dashboard SHALL remove the Quick_Link from Local_Storage and remove the button from the display.
7. THE Dashboard SHALL persist all Quick_Links across page reloads using Local_Storage and restore them in their original creation order on load.

---

### Requirement 10: Light / Dark Theme

**User Story:** As a User, I want to switch between a light and dark color theme, so that I can choose the visual mode that suits my environment or preference.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a clearly labeled toggle control (e.g., a button or switch) for switching between the Light and Dark themes.
2. WHEN the User activates the theme toggle, THE Dashboard SHALL apply the selected theme to all visible UI elements — including but not limited to backgrounds, text colors, border colors, icon fills, and interactive control styles — without a page reload.
3. WHEN the User activates the theme toggle, THE Dashboard SHALL save the selected theme identifier ("light" or "dark") to Local_Storage under the key `dashboard_theme`.
4. WHEN the Dashboard loads, THE Dashboard SHALL read `dashboard_theme` from Local_Storage and apply the stored theme; IF the key is absent, THE Dashboard SHALL apply the Light theme by default.
5. THE toggle control SHALL visually reflect the currently active theme at all times (e.g., showing a sun icon for Light mode and a moon icon for Dark mode).
6. IF Local_Storage is unavailable or a write to `dashboard_theme` fails, THE Dashboard SHALL still apply the selected theme for the current session and fall back to the Light theme on next load.

---

### Requirement 11: Data Persistence

**User Story:** As a User, I want all my data to be saved automatically, so that I do not lose my tasks, links, or settings when I close or refresh the browser.

#### Acceptance Criteria

1. WHEN any of the following change — Tasks, Quick_Links, custom name, timer duration, Sort_Order, or theme preference — THE Dashboard SHALL write the updated value to its designated Local_Storage key within 500 ms of the triggering user action.
2. WHEN the Dashboard loads, THE Dashboard SHALL read Tasks, Quick_Links, custom name, timer duration, Sort_Order, and theme preference from their designated Local_Storage keys and restore the corresponding UI state; IF any individual key is absent, THE Dashboard SHALL apply the documented default for that field without affecting restoration of other fields.
3. IF Local_Storage contains a value for a given key that cannot be parsed into the expected data type or structure, THEN THE Dashboard SHALL discard that value, apply the documented default, and display a non-blocking warning informing the User that some saved data was unreadable and has been reset.
4. IF Local_Storage is unavailable (e.g., storage quota exceeded or private browsing with storage disabled), THEN THE Dashboard SHALL display a non-blocking warning banner once on load informing the User that data will not be persisted, while keeping all Dashboard functionality accessible.

---

### Requirement 12: Browser Compatibility and File Structure

**User Story:** As a User, I want the Dashboard to work reliably in any modern browser without installation, so that I can use it as a regular web page or browser extension.

#### Acceptance Criteria

1. THE Dashboard SHALL operate without JavaScript errors in the browser console, without broken layouts, and with all acceptance criteria in this document passing in the latest major stable release of Chrome, Firefox, Edge, and Safari, using only Web APIs natively available in those browsers (no plugins or polyfills required).
2. THE Dashboard SHALL consist of exactly one HTML file at the project root, exactly one CSS file located in a `css/` directory, and exactly one JavaScript file located in a `js/` directory; no other CSS or JavaScript files SHALL be loaded.
3. THE Dashboard SHALL not make any network requests to a backend server; all reading, writing, and computation SHALL occur entirely within the browser client.
4. WHEN the Dashboard is opened on a device with a broadband connection (≥ 25 Mbps download) and an empty Local_Storage state, THE Dashboard SHALL reach a Time to Interactive of 3 seconds or less as measured by the browser's Performance API.
