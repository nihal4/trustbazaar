# ZAP baseline: scan and triage (U9-04, SEC-SDL-08)

SEC-SDL-08 asks for an OWASP ZAP baseline against the release candidate, with its findings triaged before the demonstration. This file is the record of the run of 2026-11-29 and of what each finding means. The raw reports are in [`zap/`](zap/).

## What was scanned

| | |
|---|---|
| Scanner | OWASP ZAP 2.17.0, image `ghcr.io/zaproxy/zaproxy:stable` |
| Target | A fresh copy of the whole system built from `main` at `af3e5b7` (after #349), started with `docker compose up --build -d --wait` as the Compose project `zapscan` on port 18080, and checked with `scripts/compose_smoke.sh` first. The running development system was not touched. |
| Run 1, the baseline | `zap-baseline.py -t http://host.docker.internal:18080 -j -m 3`: the passive baseline, with the AJAX spider (`-j`) because the page is a React single-page application. 72 URLs. |
| Run 2, the API | `zap-api-scan.py -t docs/api/openapi.json -f openapi -S`: the 305 operation URLs of the repository's OpenAPI file, in safe mode (`-S`: passive rules only, no attack). |

To repeat it on a release candidate, start the workflow `security` by hand with `zap` ticked (`.github/workflows/security.yml`), or use the two commands above against a copy started with `TB_HTTP_PORT=18080 COMPOSE_PROJECT_NAME=zapscan docker compose up --build -d --wait`.

## Result

| Run | Fail | Warn | Pass |
|---|---|---|---|
| Baseline (72 URLs) | 0 | 6 | 62 |
| API, passive (305 URLs) | 0 | 0 | 119 |

Nothing needs a code change before the demonstration. Every warning is on a static file or is informational, and the 6 warnings are all accepted below.

## What the scan did and did not reach

Read the result with this in mind; a passing rule only means something where the scanner saw the thing it checks.

- **Reached:** the four documents' public routes (`/`, `/signin`, `/help/terms`, `robots.txt`, `sitemap.xml`), every hashed asset the AJAX spider loaded, and every API operation of the OpenAPI file.
- **Not reached, signed-in screens.** The scan had no session. Pages and API calls that need one answered 401 or the sign-in page, so cookie rules (`Secure`, `HttpOnly`, `SameSite`) saw no cookie from us. Those attributes are shown by `backend/test/security/SEC-SES-01.spec.ts` and the cookie tests, not by this scan.
- **Not reached, the API's bodies.** Most operations answered 400 or 401 to an empty request, so the API run checks headers, content types and the error format, not what a signed-in answer contains.
- **Not run:** an active scan (attacks), a signed-in scan, and any check of TLS. The system ran over plain HTTP on localhost, so HSTS and the TLS settings were not seen; they belong to the TLS front on the release host (see ASVS V3.4.1 and V12 in [`asvs-5.0-level2.md`](asvs-5.0-level2.md)).

## Triage of the warnings

| Rule | Risk | Where | Verdict | Reason |
|---|---|---|---|---|
| 10049 Storable and Cacheable Content (and its "Non-Cacheable" twin) | Informational | the hashed files in `/assets/`, and the documents | **Accepted** | By design (NFR-PERF-07). Hashed build files are `public, max-age=31536000, immutable`, which is right for files whose name changes with their content, and hold no user data. The documents are `no-cache`, so they are stored but revalidated every time. Per-user data comes only from the API, which is not cached this way. |
| 10063 Permissions Policy Header Not Set | Low | `.js` files in `/assets/` | **False positive** | The policy applies to documents, and every document sets it (`docs/design/web/container/tb/*-headers.conf`; the same scan did not flag the documents). A header on a script file has no effect. |
| 10096 Timestamp Disclosure, Unix | Low | `tokens-*.js` | **False positive** | Ten-digit numeric constants inside a bundled library chunk that fall in the Unix-time range. They are not times from our system and disclose nothing. |
| 90004 Cross-Origin-Embedder-Policy missing | Low | the documents | **Accepted** | `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin` are set. COEP is needed only for cross-origin isolation (for example `SharedArrayBuffer`), which the application does not use, and `require-corp` could break the hosted payment pages. To revisit if isolation is ever needed. |
| 10027 Suspicious Comments | Informational | `/early.js` | **Accepted** | The match is the word "query" in a comment that explains why the listing request is started early. The file is public and holds no credential or internal address. |
| 10109 Modern Web Application | Informational | `/`, `/signin`, `robots.txt` | **Informational** | Tells the scanner it faces a single-page application; the reason the AJAX spider was used. |
| 120000 Information in Browser localStorage | Informational | `/`, `/signin`, `/help/terms` | **Accepted** | The values are `tb-lang` (language) and `tb-theme` (light or dark). No token and no personal data is kept in browser storage (SEC-SES-03; ASVS V14.3.3). |

## Found while preparing this, outside ZAP

These are not ZAP findings. They are recorded here because they were seen while checking the ASVS rows, and they matter for the release (U9-06).

1. **The address of the client behind a TLS front** (ASVS V15.3.4). *Fixed by U9-08, see below.* The backend trusts one proxy hop, the web container's nginx, which appends the address it sees to `X-Forwarded-For`. With the TLS front of `docker-compose.prod.yml` in front of nginx, the address nginx sees is the front's, so every visitor would look like one address to the IP-based rate limits (SEC-ABU-01) and to the source address of the log (SEC-LOG-03). nginx needs `real_ip_header X-Forwarded-For` and `set_real_ip_from <the front>` (and the backend's trusted hops adjusted to match). Not changed in U9-04; U9-08 did it: nginx sets one forwarded address, and `real-ip-front.conf` (mounted by `docker-compose.prod.yml`) takes the visitor's address from the front's `X-Forwarded-For`.
2. **`trustbazaar-demo-credentials.txt` is tracked in git.** It holds the passwords of the demonstration accounts (`@trustbazaar.test` addresses, local use only) and says on its first lines "Do not commit this file". It came in with the commit that finished U11-21. The accounts are fake, but the file and `demo-seed.js` should not be in the release (ASVS V6.3.2), and the file contradicts the rule of `CLAUDE.md` about committing credentials. Not removed here; the owner decides whether to delete it from the tree or keep it out of the release image.
