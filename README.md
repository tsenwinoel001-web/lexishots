# Lexishots

Photography and videography website: https://lexishots.vercel.app

- `index.html`: the whole site (portfolio, packages, booking form, payments)
- `api/checkout.js`: creates Stripe checkout for deposits and invoices (needs `STRIPE_SECRET_KEY` in Vercel)
- Bookings are saved in the Supabase project "Lexishots" (table `bookings`) and emailed via FormSubmit
- Photos and videos sit next to `index.html`; the music video goes in as `mv1.mp4`
