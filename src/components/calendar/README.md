# Follow-Up Calendar Component

> **Not in the app right now.** Nothing renders this component since it was taken off the Dashboard in July 2026 (commit `3382dc6`). The code and its tests are kept so it can be brought back; see [GOOGLE_CALENDAR_SETUP.md](../../../GOOGLE_CALENDAR_SETUP.md).

A calendar component for tracking follow-ups from deals, leads and Google Calendar events.

## Structure

### Main Component
- **FollowUpCalendar.jsx** - Main component that orchestrates the calendar functionality
- **GoogleCalendarAuth.jsx** - The Google sign-in button and the OAuth code exchange (with `public/callback.html`)

### Components (in `/components`)
- **CalendarControls.jsx** - Month navigation buttons and month display
- **CalendarGrid.jsx** - Full calendar grid display with day cells
- **CalendarDay.jsx** - Individual day cell with event badges
- **CalendarSidebar.jsx** - Sidebar with accounts, Google Calendar auth, and upcoming events
- **EventDetailsModal.jsx** - Modal showing full details of a selected event
- **DayEventsModal.jsx** - Modal showing all events for a selected day
- **AddAccountModal.jsx** - Modal for adding new accounts

### Hooks (in `/hooks`)
- **useFeedbackData.js** - Combines deals, leads, and Google events into a single array
- **useFollowUpsByDate.js** - Organizes follow-ups by date for the selected month

### Styles
- **FollowUpCalendar.css** - Styling for the calendar
- **GoogleCalendarAuth.css** - Styling for the sign-in button

## Features

### Calendar Grid
- Monthly view with day cells
- Today's date highlighted with blue border and background
- Event badges showing up to 2 events per day
- "+N" indicator for overflow days with 3+ events
- Click events to view full details
- Click "+N" to see all events for that day

### Event Types
- **Leads** - Lead follow-ups (marked with "L")
- **Deals** - Closed deals (marked with "D")
- **Google Calendar** - Synced Google Calendar events (marked with "C")

### Sidebar
- Account management (add/remove accounts)
- Google Calendar integration with OAuth
- Upcoming follow-ups list (next 10 events)

### Modals
- Event details modal showing:
  - Event type and title
  - Date/time
  - Description (for Google Calendar events)
  - Source account
- Day events modal showing all events for selected day
- Add account modal for manual account entry

## Usage

```jsx
// from src/components/crm/components/, where it used to be rendered
import FollowUpCalendar from '../../calendar/FollowUpCalendar';

<FollowUpCalendar
  isOpen={isCalendarOpen}
  onClose={() => setIsCalendarOpen(false)}
  deals={dealsData}
  leads={leadsData}
  currentUser={user}
/>
```

### Props
- **isOpen** (boolean) - Controls visibility of the calendar modal
- **onClose** (function) - Callback when modal is closed
- **deals** (array) - Array of deal objects with `closedDate` and `address` properties
- **leads** (array) - Array of lead objects with `followUpDate` and `address` properties
- **currentUser** (object) - Current user object with `firstName` property

## Data Flow

1. **Data Collection**
   - `useFeedbackData` hook combines deals, leads, and Google events
   - Only includes deals with `closedDate` and leads with `followUpDate`

2. **Data Organization**
   - `useFollowUpsByDate` organizes all events by day of month
   - Only includes events from the currently viewed month/year

3. **Rendering**
   - `CalendarGrid` renders calendar structure
   - `CalendarDay` components render individual days with event badges
   - Event badges are clickable to show details

4. **User Interaction**
   - Click event badge → `EventDetailsModal` opens
   - Click "+N" indicator → `DayEventsModal` opens
   - Click Google Calendar auth → Opens OAuth flow
   - Add/remove accounts → Updates sidebar

## Testing

Tests are in `__tests__/`:

- **Hooks** - `useFeedbackData.test.js`, `useFollowUpsByDate.test.js`
- **Components** - `CalendarControls`, `CalendarDay`, `CalendarGrid`, `DayEventsModal`, `EventDetailsModal` (no tests yet for `CalendarSidebar`, `AddAccountModal` or `GoogleCalendarAuth`)

Run tests with:
```bash
npm test
```

## Styling

The calendar uses CSS custom properties for theming:
- `--text` - Text color
- `--muted` - Muted text color
- `--panel` - Panel background color
- `--line` - Border color
- `--blue` - Primary accent color
- `--red` - Error/delete color

All styles are scoped to `.calendar-modal` and related classes.

## Performance

- Uses `useMemo` for expensive calculations (organizing events by date)
- Events are fetched per account for the month on screen
- Local storage for persisting Google Calendar accounts
- Prevents background scroll when modals are open

## Integration Points

- **Google Calendar API** - Via the Vercel functions `/api/exchange-code` and `/api/fetch-events` on the live site, and the local server in `server/` (port 5000) in development
- **Firestore** - Deals and leads come from Firestore (via parent component)
- **localStorage** - Persists connected Google Calendar accounts
- **Browser APIs** - localStorage, Date, toLocaleString for formatting
