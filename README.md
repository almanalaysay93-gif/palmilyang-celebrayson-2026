# PALMilyang Celebrasyon 2026

A single-page site for **JCI Tagum Palm City**'s New Year raffle for a cause: a public page for ticket buyers and a local organizer dashboard for the ticket team.

- **Ticket price:** ₱100
- **Draw day:** December 28, 2026
- **Prizes:** 10 in all, ₱20,000 total — 43-inch Smart TV (₱8,000), Smartphone (₱4,000), ₱2,000 cash, plus Air Fryer, Rice Packages ×2, Rice Cooker, Electric Fan and Media Noche Packages ×2.

## Open it

No install, no build, no server. Open `index.html` in any modern browser (double-click it, or drag it into a browser window). The poster image loads from `assets/`.

## Organizer view

Click **Organizer** in the header, or open `index.html#organizer`.

From there the ticket team can:

- add, edit and delete buyers (name, contact, seller, quantity, notes);
- issue sequential ticket numbers (`PC26-0001`, `PC26-0002`, …) from a configurable prefix, start number and digit count;
- mark tickets paid / unpaid and see issued, paid, collected and outstanding totals;
- search by name, contact or ticket number and filter by payment status;
- export the ticket list as CSV, and back up / restore all data as JSON;
- draw a random winner from **paid tickets only**, with a timestamped record of every draw;
- print the ticket list.

## Your data stays in this browser

Everything is saved in this browser's `localStorage` — nothing is sent to a server, and no account is needed. That also means:

- data is per browser and per device;
- clearing browser data deletes it;
- use **Export JSON** for backups, and **Import JSON** to move the list to another phone or computer.

The organizer view is not password-protected. It is meant for Al and the ticket sellers on their own devices.
