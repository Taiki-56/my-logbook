# AWS Migration: Architecture Design

- Status: Accepted (trial deploy passed; DNS still points to the current host)
- Date: 2026-12-23

## Goals

1. Host the application on AWS with infrastructure defined as code.
2. Keep running costs as low as possible.
3. Keep the public site, admin screens, and contact form working without splitting the app.

## Target architecture

```mermaid
flowchart LR
  U[Readers / Admin] --> CF[CloudFront]
  CF --> S3A[(S3: static assets)]
  CF --> L[Lambda: Next.js server]
  L --> DB[(Supabase PostgreSQL)]
  L --> R[Resend]
  L --> G[Gemini API]
  U --> CFM[CloudFront: media] --> S3M[(S3: images)]
  GH[GitHub Actions] -->|OIDC| CDK[AWS CDK deploy]
  GH -->|daily dump| S3B[(S3: private backups)]
```

## Decisions

| Area | Decision | Reason |
|---|---|---|
| Compute | Next.js on Lambda behind CloudFront | No always-on server; no need to split the app |
| IaC | AWS CDK with [`cdk-nextjs`](https://github.com/cdklabs/cdk-nextjs) | AWS's own IaC tool; built on the Next.js adapter API |
| Database | Stay on Supabase | Free tier; moving to RDS or Aurora adds cost without a functional gain |
| Images | S3 + CloudFront | Avoids Supabase storage and egress limits |
| Backups | Daily dump to a private S3 bucket | Do not rely on free-tier backups |
| CI/CD | GitHub Actions with OIDC | No long-lived AWS keys |

## Alternatives considered

| Option | Why not |
|---|---|
| Static export to S3 | Server Actions and the proxy are unsupported; requires splitting the app |
| Amplify Hosting | Little control over the infrastructure |
| SST + OpenNext | Upstream activity has slowed ([sst#7029](https://github.com/anomalyco/sst/issues/7029)) |
| ECS Fargate | Always-on cost |
| Aurora Serverless v2 | Roughly USD 5-12 per month (estimate) |

## Compatibility check (2027-01-02)

Checked against the `cdk-nextjs` 0.8.10 documentation and a local `cdk synth`, before the trial deploy.

| Item | Result |
|---|---|
| Next.js 16.5.3, Node.js 26 | Within the requirements (16.4.5+, 22.2+) |
| Construct | `NextjsGlobalFunctions`: Lambda (zip, no Docker) + CloudFront + S3 + DynamoDB |
| Prisma | Uses the `pg` driver adapter, so no Prisma engine binary is needed |
| `bcrypt`, `sharp` | Linux binaries are in the package |
| Fixed-cost resources | None in the template (no NAT Gateway, load balancer or WAF) |
| Request bodies from a browser | Signed by a wrapper that `cdk-nextjs` adds, so Server Actions need no change |

Settings the app needs, all in `infra/app.ts`:

- `cdk-nextjs` copies `.env` into the Lambda package. `infra/removeEnvFiles.ts` deletes it before zipping and
  fails the build if the staged layout changes.
- Lambda and CloudFront time out after 30 seconds by default; both are raised to 60 for AI translation.
- `AUTH_TRUST_HOST=true` for Auth.js behind CloudFront.
- `maxDuration` in `vercel.json` and in routes is ignored on AWS.

## Estimated monthly cost

About USD 0.5-1 at the current traffic, excluding the domain. This is an estimate, not a measurement.

| Service | Expected cost |
|---|---|
| Lambda | Within the free tier (1M requests and 400,000 GB-seconds per month) |
| CloudFront | Within the [always-free tier](https://aws.amazon.com/cloudfront/pricing/pay-as-you-go/) (1 TB and 10M requests per month) |
| [Secrets Manager](https://aws.amazon.com/secrets-manager/pricing/) | USD 0.40 (one secret) |
| S3, DynamoDB, CloudWatch Logs | A few cents |

- The AWS account must be on the **Paid plan**: a [Free plan](https://aws.amazon.com/free/) account closes after
  6 months or when its credits run out.
- The CloudFront flat-rate Free plan lists no custom caching rules, which Next.js needs, so use pay-as-you-go.
- Pointing the apex domain at CloudFront may require Route 53 (USD 0.50 per month); decide at the DNS switch.

## Trial deploy

Requires AWS CLI credentials for an IAM user. Prefer `aws login` (AWS CLI 2.32+, `SignInLocalDevelopmentAccess`)
over long-lived access keys.

1. Set `AWS_DATABASE_URL` in `.env` to the Supabase transaction pooler URL (port 6543).
2. `aws login` (skip if the CLI already has credentials)
3. `pnpm aws:secrets` saves the runtime secrets to Secrets Manager (`my-logbook/app`).
4. `pnpm cdk bootstrap` (once per account and region)
5. Stop `pnpm dev`, then `pnpm cdk diff` and `pnpm cdk deploy`.

Redeploy after changing a secret. `pnpm cdk destroy` removes the stack; the secret and the bootstrap stack stay.

## Trial deploy result (2027-01-02): go

| Check | Result |
|---|---|
| Public pages in four locales, sitemap, robots.txt, static assets | Passed |
| `proxy.ts` redirects, compared with the current host | Same behavior |
| Admin login, post saving, image upload, AI translation | Passed |
| Contact form (notification and auto-reply) | Passed |
| Lambda logs | No errors or timeouts; longest request 6.7 s, peak memory 355 MB |

## Constraints and open questions

- `cdk-nextjs` is marked experimental: its version is pinned.
- Lambda limits request payloads to 6 MB, but image uploads currently allow 10 MB: upload directly to S3.
- The backup bucket must block public access, expire old objects, and be restore-tested. Dumps must never
  appear in GitHub artifacts or logs, because this repository is public.

## Migration plan

1. Upgrade Next.js.
2. Set up the AWS account (MFA, least-privilege access, budget alert).
3. Trial deploy with CDK while DNS still points to the current host. The trial uses the production database.
4. Move images to S3 and update stored URLs (keep the originals until verified).
5. Add CI/CD and database backups.
6. Switch DNS, including the Resend verification records.

**Rollback:** keep the current hosting until the AWS deployment is verified, so DNS can be pointed back.
**Fallback:** if the trial deploy fails, evaluate the SST community fork or Amplify Hosting.
