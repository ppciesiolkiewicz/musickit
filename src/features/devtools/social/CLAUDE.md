# Social and brand copy

This folder holds attunr's social-media words: the profile names, bios and post text (`brandText.ts`, shown on
/admin/content/brand), the platform research (`socialResearch.ts`, shown on /admin/content/social), and the first posts (`firstPosts.ts`, shown
on /admin/content/posts), and the founder's own ideas (`myIdeas.ts`, shown on /admin/content/social/ideas).

Before writing or changing any of it, load the skills in `.claude/skills/` here that fit the job:

- profile name, bio, captions that should rank in search: `instagram-seo`
- the first line or first seconds of a post: `hook-writer`
- captions: `caption-writer`; carousels: `carousel-writer`; Reels and TikToks: `reels-script`, `short-form-video-script`
- posts about building attunr: `behind-the-scenes-and-founder`
- what to post and why reach is stuck: `instagram-growth`

These skills come from the GitHub source `social-media-skills/skills` at commit f28cef2 (copied from
../carbon-kinetics). They are general; attunr's own wording rules still apply. The words must say what the landing
page (src/components/landing/home/AutoplanHome.tsx) and the link preview (src/app/layout.tsx) say, and
`brandText.test.ts` holds every text inside its platform's limit.

Never make up numbers (search volume, reach, followers): `socialResearch.ts` holds only figures read from the
platforms, with the date in `SOCIAL_CHECKED`.
