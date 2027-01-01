/**
 * AWS CDK app that deploys the blog as Lambda functions behind CloudFront (cdk-nextjs).
 * Run it through the pnpm "cdk" script from the repository root.
 */

import { App, CfnOutput, Duration, RemovalPolicy, SecretValue, Stack } from "aws-cdk-lib";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { NextjsGlobalFunctions } from "cdk-nextjs";
import { join } from "node:path";
import { SECRET_KEYS, SECRET_NAME } from "./secretKeys";

// ! Next.js inlines NEXT_PUBLIC_* at build time, and synth runs the build, so set it here
process.env.NEXT_PUBLIC_SITE_URL = "https://www.mylogbook.me";

// * AI translation takes far longer than the 30-second defaults of Lambda and CloudFront
const REQUEST_TIMEOUT = Duration.seconds(60);

const app = new App();

// * Same region as the Supabase database, to keep queries fast
const stack = new Stack(app, "MyLogbook", { env: { region: "ap-northeast-1" } });

// ! The template only holds {{resolve:secretsmanager:...}} references, never the values.
// * CloudFormation resolves them on deploy, so redeploy after changing a secret.
const secrets = Object.fromEntries(
  SECRET_KEYS.map((key) => [key, SecretValue.secretsManager(SECRET_NAME, { jsonField: key }).unsafeUnwrap()])
);

const nextjs = new NextjsGlobalFunctions(stack, "Nextjs", {
  buildDirectory: join(import.meta.dirname, ".."),
  // ! cdk-nextjs copies .env into the Lambda package, which would upload every local secret
  buildCommand: "pnpm build && pnpm exec tsx infra/removeEnvFiles.ts",
  overrides: {
    nextjsFunctions: {
      functionProps: {
        timeout: REQUEST_TIMEOUT,
        // * Lambda keeps logs forever by default, which costs more every month
        logGroup: new LogGroup(stack, "ServerLogs", {
          retention: RetentionDays.ONE_MONTH,
          removalPolicy: RemovalPolicy.DESTROY
        }),
        environment: {
          ...secrets,
          // * Lets Auth.js use the host forwarded by CloudFront instead of the Lambda URL
          AUTH_TRUST_HOST: "true"
        }
      }
    },
    nextjsDistribution: {
      dynamicFunctionUrlOriginWithOACProps: { readTimeout: REQUEST_TIMEOUT }
    }
  }
});

new CfnOutput(stack, "Url", { value: nextjs.url });
