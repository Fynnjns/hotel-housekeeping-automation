# Hotel Housekeeping Automation

## 🎬 Demo Video
[Download the workflow demonstration](https://github.com/Fynnjns/hotel-housekeeping-automation/releases/download/v1.0.0/hotel-housekeeping-demo.mov)

A reproducible n8n portfolio project that turns hotel reservation records into a daily housekeeping schedule and synchronizes it with Google Calendar.

**Status:** Functional prototype tested end-to-end using synthetic booking data. No live hotel system, real guest information, or paid AI API is required.

## Why this matters

Hotel and vacation rental staff often have to compare checkout dates with cleaning capacity, manually create appointments and keep them up to date as reservations change. This workflow automates that repetitive coordination and flags exceptions for a human to review.

## How it works

```mermaid
flowchart LR
    A["Manual trigger"] --> B["Google Sheets: bookings"]
    B --> C["Validate & schedule"]
    C --> D["Upsert housekeeping plan"]
    D --> E["Read plan once"]
    E --> F["Prepare calendar events"]
    F --> G["Look up existing events"]
    G --> H["Create or update"]
    H --> I["Google Calendar"]
```

- **Booking validation:** unique booking IDs, valid stay dates, overlapping reservations, recognized room types.
- **Scheduling:** one simulated cleaning team, 11:00–15:00 local time. Standard rooms take 30 minutes, doubles 45 minutes, suites 60 minutes.
- **Calendar synchronization:** deterministic event IDs derived from booking IDs; updates instead of duplicate appointments.
- **Exceptions:** cancellations, pending reservations and invalid records are flagged. If an event previously existed, it remains visible as a transparent, non-blocking history entry. A reservation that was never scheduled does not create an unnecessary appointment.
- **Privacy:** only synthetic room and booking IDs, no guest names, no invitations, and no outbound emails.

## Requirements

- n8n with Google Sheets, Code and HTTP Request nodes
- Google account, private demo spreadsheet and separate test calendar
- Google OAuth credentials with access to the relevant Google Sheets, Drive and Calendar APIs

## Setup

1. Create a Google spreadsheet with tabs named `Bookings` and `Housekeeping`.
2. Import `samples/bookings.csv` into the Bookings tab. Preserve date fields as plain ISO text (`YYYY-MM-DD`); use the exact column names.
3. Import `samples/housekeeping-template.csv` into Housekeeping (headers only).
4. Create a separate Google Calendar named **Hotel Cleaning DEMO** and copy its calendar ID from its settings. Do not select your primary calendar.
5. Import `workflows/hotel-automation.json` into n8n.
6. In all three Google Sheets nodes replace `YOUR_DEMO_SPREADSHEET_ID` with the ID from the spreadsheet URL, and select your Google Sheets OAuth credential.
7. In `Prepare Calendar Events`, replace `PASTE_DEMO_CALENDAR_ID_HERE` with the test calendar ID. Select your Google Calendar OAuth credential in both HTTP Request nodes. See the [n8n Google OAuth documentation](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/).
8. Run the workflow manually. On the first run, ten sample bookings produce eight active appointments, one cancelled booking and one pending booking. Check the calendar between January 5 and 10, 2027.

Do not upload your configured export containing live spreadsheet or calendar IDs or credential references. No credentials are included in this repository.

## Verification

Run the dependency-free JavaScript tests if Node.js is installed:

```bash
node tests/workflow.test.cjs
```

The tests execute the Code node logic directly with mock API responses. The private configured prototype was also tested live in n8n with Google Sheets and a separate Google Calendar.

| Scenario | Expected behavior |
| --- | --- |
| First execution | 8 scheduled events from 10 bookings |
| Repeat execution | Existing rows and events updated; no duplicates |
| Confirm pending reservation | New cleaning appointment |
| Cancel confirmed reservation | Existing appointment marked CANCELLED and free |
| Initially cancelled reservation | No calendar event created |
| Reschedule checkout | Same event ID moves to updated date |
| Invalid dates | REVIEW; old appointment does not block the slot |
| Return to pending | ON_HOLD; previous appointment does not block the slot |

## Scope and next steps

The current demo is manually triggered and uses Google Sheets as the reservation source. A production integration could add a verified booking-system webhook or scheduled trigger, multiple cleaning teams, completion status, monitoring, retries, access control, and operational approvals. Keep cancelled source rows rather than deleting them. This is a prototype, not a production-ready property management system. No measured time-saving claim is made.

## Files

- `workflows/hotel-automation.json` — sanitized combined n8n workflow
- `samples/bookings.csv` — ten fictional reservation records
- `samples/housekeeping-template.csv` — output tab headers
- `tests/workflow.test.cjs` — local validation of workflow logic

