# AWS Migration: Architecture Design

- Status: Accepted (not implemented yet)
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

## Estimated monthly cost

About USD 1-3, excluding the domain. This is an unverified estimate: check the generated CloudFormation
template for fixed-cost resources (for example a NAT Gateway) before the first deploy.

## Constraints and open questions

- `cdk-nextjs` is marked experimental: pin its version.
- It requires Next.js 16.4.5+ and Node.js 22.2+.
- `proxy.ts` support is unconfirmed.
- Lambda limits request payloads to 6 MB, but image uploads currently allow 10 MB: upload directly to S3.
- AI translation may exceed the default CloudFront origin timeout: measure it.
- Database connections from Lambda should go through the Supabase connection pooler.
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
