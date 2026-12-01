# REST API

Base URL: `http://127.0.0.1:5000/api`. Use JSON bodies. Sessions use the `aurastay.sid` cookie. Postman automatically keeps cookies between requests. Mutating browser requests must have the same origin as the application. API failures return `{ "message": "..." }` with an appropriate HTTP status.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Readiness |
| GET | `/hotels` | Public | Active hotel cards |
| GET | `/rooms` | Public | Availability; query `city`, `keyword`, `checkIn`, `checkOut`, `guests`, `type`, `maxPrice` |
| GET | `/overview` | Public | Public aggregate counts |
| GET | `/reviews?count=4` | Public | Approved recent reviews |
| GET | `/auth/me` | Public | Current session user or null |
| POST | `/auth/register` | Public | `fullName`, `email`, `phone`, `password`, `confirmPassword` |
| POST | `/auth/login` | Public | `email`, `password`, `role` (`Guest` or `Admin`) |
| POST | `/auth/logout` | Public | End session; body `{}` |
| PATCH | `/auth/profile` | Signed in | `fullName`, `email`, `phone` |
| POST | `/reviews` | Signed in | `hotelId`, `rating` (1–5), `comment` |
| GET | `/bookings` | Signed in | Own bookings; administrators see all |
| POST | `/bookings` | Signed in | `roomId`, `roomUnits: 1`, `checkIn`, `checkOut`, `guests`, `guestName`, `guestEmail`, `guestPhone`, `specialRequest` |
| PATCH | `/bookings/:id/cancel` | Owner/admin | Cancel eligible reservation; body `{}` |
| POST | `/bookings/:id/payment` | Owner/admin | `method`, `payerName`; Card also requires `cardHolderName`, `cardNumber`, `expiry`, `cvv`, `billingAddress` |
| GET | `/admin/metrics` | Admin | Business aggregates |
| GET | `/admin/bookings` | Admin | Complete ledger |
| PATCH | `/admin/bookings/:id/status` | Admin | `status`: Pending, Confirmed, CheckedIn, Completed, Cancelled |
| GET/POST | `/admin/hotels` | Admin | List/create hotels |
| PUT | `/admin/hotels/:id` | Admin | Edit hotel fields |
| PATCH | `/admin/hotels/:id/active` | Admin | `isActive` boolean |
| GET/POST | `/admin/rooms` | Admin | List/create room packages |
| PUT | `/admin/rooms/:id` | Admin | Edit room fields |
| PATCH | `/admin/rooms/:id/active` | Admin | `isActive` boolean |
| GET | `/admin/reviews` | Admin | All reviews |
| PATCH | `/admin/reviews/:id` | Admin | `isApproved` boolean |
| DELETE | `/admin/reviews/:id` | Admin | Remove review |

Payment amounts and owner identities are computed by the server. A cancelled reservation cannot be reopened through status editing because its inventory has been released. Demo payments do not contact a payment processor.
