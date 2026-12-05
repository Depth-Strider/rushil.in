# Deploying

Status: **not yet set up.** Deployment is phase 5 of the build. Nothing in this repository
uploads to the server yet, and nothing will without your go-ahead.

## Where the finished site is

The `main` branch holds the source: Markdown, components and config. Astro turns these into
the finished pages (`index.html` and so on) when the site is built. You never write `index.html`
by hand.

Every time `main` changes, GitHub Actions builds both sites (`.github/workflows/publish.yml`)
and saves the finished files to two branches:

| Branch         | Contains                                             | Goes to on the server |
| -------------- | ---------------------------------------------------- | --------------------- |
| `site-main`    | rushil.in: `index.html`, `.htaccess`, `_astro/`, ... | `public_html/`        |
| `site-profile` | profile.rushil.in                                    | `profile.rushil.in/`  |

These branches are generated. Do not edit them; edit `main`.

### Option A: cPanel Git Version Control (no SSH needed)

1. cPanel > Git Version Control > Create. Turn on "Clone a Repository".
2. Clone URL: `https://github.com/Depth-Strider/rushil.in.git` (the repository must be public
   for this, or use an SSH deploy key for a private one).
3. Repository path: `repositories/rushil-site` (not `public_html`). Name: rushil-site.
4. After it clones, open Manage > Basic Information, set Checked-Out Branch to `site-main`.
5. Pull or Deploy > Update from Remote, then Deploy HEAD Commit. The `.cpanel.yml` in the branch
   copies the site into `public_html/`.
6. Repeat with path `repositories/rushil-profile` and branch `site-profile` for the CV.

To publish a later change: Update from Remote, then Deploy HEAD Commit.

### Option B: download and upload

On GitHub, switch to the `site-main` branch > Code > Download ZIP, then upload and extract it
into `public_html/` with cPanel File Manager.

## Plan (from the specification)

1. GitHub Actions builds both sites and runs the tests on every push (already live: `.github/workflows/ci.yml`).
2. A deploy workflow uploads the build to `staging.rushil.in` with rsync over SSH, using a
   dedicated deploy key stored as a GitHub encrypted secret.
3. After the production checklist passes on staging, a "Promote to production" workflow uploads
   the same build to `public_html/` (rushil.in) and `profile.rushil.in/`.

## Manual fallback

```sh
npm run build
# upload sites/main/dist/ to public_html/ and sites/profile/dist/ to profile.rushil.in/
```

Keep the existing PDF at `profile.rushil.in/cv.pdf` so old links work.

## To record before the first deploy

- Host name, SSH port and user (stored as GitHub secrets, never in this file)
- The host key fingerprint
