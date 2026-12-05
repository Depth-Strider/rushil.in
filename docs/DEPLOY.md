# Deploying

Status: **not yet set up.** Deployment is phase 5 of the build. Nothing in this repository
uploads to the server yet, and nothing will without your go-ahead.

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
