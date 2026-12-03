# CloudPulse architecture

```mermaid
flowchart LR
    User([Operations team]) --> CF[Amazon CloudFront]
    CF --> S3[(Amazon S3<br/>Static frontend)]
    User --> API[Amazon API Gateway<br/>HTTP API]
    API --> Lambda[AWS Lambda<br/>Incident service]
    Lambda --> DDB[(Amazon DynamoDB<br/>Incidents)]
    Lambda --> CW[Amazon CloudWatch<br/>Logs and metrics]
    IAM[AWS IAM] -. least-privilege role .-> Lambda
```

## Request flow

1. CloudFront delivers the dashboard globally over HTTPS.
2. The browser calls the API Gateway HTTP API.
3. API Gateway invokes the Lambda incident service.
4. Lambda validates the request and reads or writes DynamoDB.
5. CloudWatch records Lambda invocations and errors.

## Reliability and security

- DynamoDB on-demand capacity scales without capacity planning.
- Point-in-time recovery protects against accidental data loss.
- S3 blocks public access and CloudFront uses Origin Access Control.
- The Lambda execution role is limited to operations on the incidents table.
- CloudFront redirects HTTP requests to HTTPS.
