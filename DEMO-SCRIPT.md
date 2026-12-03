# 2-minute CloudPulse demo

## Opening — 15 seconds

"CloudPulse is a serverless incident operations platform built on AWS. It helps teams record, prioritize, investigate, and resolve production incidents."

## Dashboard — 20 seconds

"The interface is delivered from Amazon S3 through CloudFront. I can filter incidents and see live totals for open, investigating, resolved, and critical incidents."

## AWS flow — 25 seconds

"The frontend calls API Gateway, which invokes an AWS Lambda service. Lambda validates each request and persists incident records in Amazon DynamoDB."

## Live action — 45 seconds

1. Create a "Checkout API latency spike" incident with Critical severity.
2. Explain that API Gateway routes the POST request to Lambda.
3. Advance it to Investigating and then Resolved.
4. Refresh the page to prove DynamoDB persistence.

## Operations — 15 seconds

"AWS IAM grants the Lambda function least-privilege access to DynamoDB, while CloudWatch records logs and Lambda metrics for operational visibility."
