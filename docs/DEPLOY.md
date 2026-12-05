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

The rule that matters: **never create the cPanel repository inside `public_html`.** cPanel keeps
its copy of the repository in a separate folder, and the deploy step copies the finished site
into `public_html` for you. If you clone into `public_html`, git collides with the files that are
already there (for example the error "untracked working tree files would be overwritten by
checkout: .htaccess").

#### 0. Back up the current site (once)

1. cPanel > **File Manager** > open `public_html`.
2. **Select All**, then **Compress** > Zip Archive, name it `backup-before-new-site.zip`.
3. Right-click the zip > **Download**. Keep it safe. You can restore the old site from it any time.

#### 1. Undo an attempt made inside public_html (only if you already tried)

1. cPanel > **Git Version Control**. Look at the _Repository Path_ column.
2. If a repository there points at `public_html` (or any folder of your live site), click
   **Remove** on it and confirm. This only stops cPanel managing it; it deletes no files.
3. In **File Manager** > `public_html`, turn on _Settings > Show Hidden Files (dotfiles)_.
   Delete only these items, which the clone added (they are the site's source code and should
   not be public): `.git`, `.github`, `.gitignore`, `.nvmrc`, `.prettierignore`,
   `.prettierrc.json`, `.stylelintrc.json`, `AGENTS.md`, `README.md`, `deploy`, `design`, `docs`,
   `package.json`, `package-lock.json`, `playwright.config.ts`, `sites`, `tests`.
   Leave everything else, including your existing `.htaccess`.

#### 2. Connect the repository (once)

1. cPanel > **Git Version Control** > **Create**.
2. Turn on **Clone a Repository**.
3. Clone URL: `https://github.com/Depth-Strider/rushil.in.git`
4. Repository Path: `repositories/rushil-site` (exactly this; the deploy file expects it).
5. Repository Name: `rushil-site`. Click **Create** and wait for the clone to finish.
6. Click **Manage** on `rushil-site`. On _Basic Information_, set **Checked-Out Branch** to
   `site-main` and click **Update**.

#### 3. Publish

1. Still in Manage, open the **Pull or Deploy** tab.
2. Click **Update from Remote**, then **Deploy HEAD Commit**.
3. Visit https://rushil.in. If the old site still shows, reload with Ctrl+Shift+R (Cmd+Shift+R on a Mac).

Deploying copies `index.html`, `.htaccess` and the rest into `public_html`, overwriting files with
the same name. It does not delete anything else that is already there.

#### 4. The CV site

Repeat step 2 with Repository Path `repositories/rushil-profile`, name `rushil-profile` and branch
`site-profile`, then step 3. It deploys into the folder `profile.rushil.in` in your home folder.
Check cPanel > **Domains**: if profile.rushil.in's document root is different, `DEPLOYPATH` in
`deploy/cpanel-profile.yml` must be changed to match.

#### Later updates

When `main` changes, GitHub rebuilds the site branches within a few minutes. Then in cPanel:
Git Version Control > Manage > Pull or Deploy > **Update from Remote** > **Deploy HEAD Commit**.

#### If something goes wrong

- _"The system cannot deploy"_: the Checked-Out Branch must be `site-main` (or `site-profile`),
  and the Repository Path must be exactly the one above.
- _Old site still showing_: clear the browser cache; check that `public_html/index.html` has
  today's date in File Manager.
- To go back to the old site: upload `backup-before-new-site.zip` to `public_html` and **Extract** it.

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
