# Post Palette Studio (PALETTE Publisher)

The authenticated creator-studio half of **Post Palette**, a dual-portal editorial
platform. Writers draft, preview, and submit rich-text blog posts; admins review,
approve, edit, or delete submissions through a full editorial workflow. The public
reader-facing portal lives in the [Viewing repository](https://github.com/Tamajit-005/Strapi).

**Live Studio:** [publisher.postpalette.online](https://publisher.postpalette.online)
**Live Blog:** [postpalette.online](https://postpalette.online)

## Features

### Editorial Workflow
- **Two-stage publishing** — user submissions enter a review queue; admins approve
  or reject with notes, which are surfaced back to the author
- **Edit requests** — unpublished drafts are directly editable; published posts
  require an admin-approved edit request
- **Deletion with undo** — 8s undo window for drafts, 10-minute cancellation window
  for published-post deletion requests (with live countdown)
- **Admin email notifications** — branded dark-theme emails on submission, edit,
  and deletion events, with per-type status badges

### Content & Media Pipeline
- **Rich-text authoring** — Markdown rendering with GFM support and sanitized raw HTML
- **Server-side image optimization** — `sharp` converts all uploads (cover and
  inline) to WebP, capped at 400KB and 1200px width
- **Content backend on Sanity Content Lake** — migrated from Strapi to cut API
  quota consumption and eliminate gateway timeouts

### Auth & Data
- **Auth0 authentication** with MongoDB user profiles
- **Optimistic UI** with in-flight mutation race-condition guards
- **Card color picker** for per-post blog card theming

## Tech Stack

| Layer      | Technology                                        |
|------------|---------------------------------------------------|
| Framework  | Next.js 15 (App Router, Server Actions, RSC)      |
| Language   | TypeScript                                       |
| Styling    | Tailwind CSS                                      |
| Database   | MongoDB (time-series post/user stores)            |
| CMS        | Sanity Content Lake (migrated from Strapi)         |
| Auth       | Auth0                                             |
| Email      | Resend (transactional email API)                  |
| Images     | sharp (WebP, 400KB cap)                           |
| Hosting    | Vercel                                            |

## Getting Started

```bash
git clone [https://github.com/Tamajit-005/blog-publish-frontend.git](https://github.com/Tamajit-005/blog-publish-frontend.git)
cd blog-publish-frontend
npm install
cp .env.example .env.local   # fill in Auth0, MongoDB, Sanity, SMTP credentials
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Releases

See the [releases page](https://github.com/Tamajit-005/blog-publish-frontend/releases)
for the full changelog, including the Strapi → Sanity migration (v1.1.0).

## Author

**Tamajit Saha** — [GitHub](https://github.com/Tamajit-005) · [LinkedIn](https://linkedin.com/in/tamajit05)
