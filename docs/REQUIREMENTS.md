# Project requirements and migration coverage

Requirements source: the user-supplied `AuraStay_Project_Overview.pdf` (three pages). Its feature matrix informs application requirements; it does not supply operating instructions or authorization beyond the user's migration request.

| No. | PDF feature | Implementation |
| --- | --- | --- |
| 1 | Hotel catalogue | Overview cards, active hotels, original seeded images and ratings |
| 2 | Room inventory | Rooms page; hotel relation, amenities and discounted prices |
| 3 | City search | Exact trimmed, case-insensitive city match |
| 4 | Advanced filtering | Keyword, guests, room type, discounted maximum price |
| 5 | Availability | Date-overlap count and capacity; inventory write conflict retries inside transactions |
| 6 | Guest registration | Server validation, unique email, bcrypt password hash |
| 7 | Guest login/logout | MongoDB-backed HTTP-only cookie sessions |
| 8 | Admin login | Separate portal and server-side role checks |
| 9 | Single room booking | One room unit, validated dates, server-calculated price and unique code |
| 10 | Booking history | Guest ownership; room/hotel details and chronological history |
| 11 | Cancellation | Owner/admin check; checked-in/completed rejection; release availability |
| 12 | Demo payment | Card/cash/transfer; reference creation and atomic paid/confirmed update |
| 13 | Guest revenue summary | Active, paid, unpaid, paid revenue, pending and total values |
| 14 | Admin ledger | All bookings with guest, hotel, room, stay and payment details |
| 15 | Dashboard metrics | Revenue, guests, active stays, pending, occupancy, rating and estimated profit |
| 16 | Reviews | Signed-in submission, rating/comment validation and moderation |
| 17 | Responsive UI | Original Bootstrap, CSS breakpoints and mobile navigation |

The role table also names hotel and room add/edit/deactivation, booking-status changes, review management, and profile management. These were not exposed in the supplied Blazor screens. The migration adds them in matching panels while retaining the original page structure above them.

## Parity details

- All 4 original hotels, 12 room packages, 79 units, public reviews, prices, discounts and image URLs are retained.
- Original CSS and Bootstrap are reused. Blazor's isolated NavLink rules did not apply to its nested component anchors; React reproduces the rendered Bootstrap appearance rather than activating those unused rules.
- Date strings represent hotel calendar days; user-facing defaults use Asia/Karachi. Check-out must be after check-in. Adjacent stays do not overlap.
- Active totals and revenue exclude Cancelled records. Paid cancellation does not invent a refund; this follows the original service.
- Original occupancy is booked room-nights divided by total inventory times 30, rather than real-time occupied rooms. The port preserves that calculation.
- Registration/session/password storage are implemented on the server. Existing local private records can be migrated without adding them to the repository.
- Original Unsplash imagery still needs an internet connection. No replacement imagery was generated.

## Verification

Run `npm test` for real MongoDB integration tests plus pricing/date/payment validation tests. Coverage includes exact city matching; all filtering criteria; role and owner restrictions; invalid registration/login; pricing tamper resistance; duplicate payments; private card-data non-retention; concurrent last-unit reservations; cancellation release; back-to-back stays; checked-in/completed cancellation rules; profile updates; reviews and hotel/room management. Run `npm run build` to verify the production bundle.
