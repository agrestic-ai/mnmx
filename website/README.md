# Agrestic landing-page prototype

Static HTML and CSS with an illustrative goal and development history. No JavaScript, build step, or runtime dependencies. Google Fonts supplies DM Sans and Manrope; system fonts are the fallback. The example does not show live project data.

## Preview

From the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory website
```

Open http://127.0.0.1:4173. The page also works directly from `index.html`.

## GitHub Pages

`.github/workflows/pages.yml` uploads this directory and deploys it on changes to `website/` on `main`, or on a manual dispatch. It uses GitHub Actions publishing, so a separate `gh-pages` branch is unnecessary. Relative asset paths support both a repository URL and a custom domain.

Preparation status on 2026-11-12: repository `agrestic-ai/agrestic` is private, default branch is `main`, and Pages is not enabled. This prototype has not been published and DNS has not been changed. Repository/docs links currently require access. Before a public launch, make those destinations publicly available or replace them with public documentation. Pages from a private organization repository requires a supported GitHub plan; enabling Pages does not itself make the source public.

1. Enable Pages with **Settings → Pages → Source → GitHub Actions**.
2. Push these files to `main`, then verify the deployment at the URL returned by the workflow.
3. Verify ownership of `agrestic.ai` in the organization's Pages settings and add the provided verification TXT record to Cloudflare.
4. Set the repository's Pages custom domain to `agrestic.ai` **before** pointing DNS at GitHub. A `CNAME` file is not used by this Actions deployment.
5. Inspect existing Cloudflare DNS records, then configure the records below. Preserve mail, verification, and unrelated service records. Resolve existing conflicting web records before adding replacements.
6. Once DNS and GitHub's certificate are ready, enable **Enforce HTTPS** and verify the apex plus `www` redirect.

### Planned Cloudflare records

Use DNS-only records during the initial GitHub domain and certificate setup.

| Type | Name | Target |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | agrestic-ai.github.io |

Recheck GitHub's current targets before applying. Cloudflare OAuth connectivity is configured, but DNS write access has not been tested; a later DNS change may require authorization for the zone.

References: [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [custom domains and DNS records](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
