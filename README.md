This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## ID + PIN account and progress sync

The app uses the existing Supabase URL and anon key environment variables. Apply
migrations `008_account_identity_and_progress.sql`,
`009_friend_network.sql`, `010_id_pin_accounts.sql`, and
`011_room_invitations.sql` to enable linked progress, unique account IDs,
friend requests, and direct room invitations.

In Supabase Auth, enable the Email provider with password sign-in and turn off
email confirmations. The app creates an internal, non-deliverable `.invalid`
email alias from each account ID so users can register and sign in with their
chosen ID and numeric PIN without entering an email address. Account IDs are
3–20 characters (`a-z`, `0-9`, `_`, `-`) and must be unique. PINs are 6–12
digits; users cannot recover a forgotten PIN, so they should choose one they
can remember.

Users can link guest progress and find friends by account ID from the profile
dialog. Profile, bookmarks, learning history, mastery, streaks, daily
missions, and local tryout history are synced; the legacy progress ID remains
stable so existing server-side scores and match history remain available.
Room hosts can invite existing friends directly to Arena, Tryout, Study, and
Boss Raid rooms; invitations expire and can be accepted or declined in-app.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
