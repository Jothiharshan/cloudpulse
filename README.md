# CloudPulse

CloudPulse is a polished incident-command demo that helps teams capture, prioritize, investigate, and resolve sample alerts. Its GitHub Pages build is a frontend-only demo; sample incidents persist in that browser using local storage.

## AWS architecture

- **Amazon S3** stores the static frontend.
- **Amazon CloudFront** provides HTTPS delivery and global caching.
- **Amazon API Gateway HTTP API** exposes the REST endpoints.
- **AWS Lambda** implements incident CRUD and health logic.
- **Amazon DynamoDB** stores incident records with on-demand capacity.
- **AWS IAM** grants the Lambda function least-privilege DynamoDB access.
- **Amazon CloudWatch** captures Lambda logs and metrics.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for a diagram and data flow.

## Project structure

```text
cloudpulse/
├── frontend/       Responsive web dashboard and compiled CSS
├── src/            Lambda incident API
├── template.yaml   AWS SAM infrastructure
├── tailwind.config.js
└── .github/workflows/pages.yml
```

## Run locally

Requirements: Node.js 20+ and Python 3.

Build Tailwind and serve the frontend locally:

```powershell
npm ci
npm run build:css
cd frontend
python -m http.server 8080
```

With `CLOUDPULSE_API_URL` blank, the app loads sample incidents and saves demo changes in the current browser. No AWS backend is needed for the hosted demo.

## Publish a demo with GitHub Pages

The repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`. After pushing the project to a GitHub repository:

1. In the repository, open **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Push to the `main` branch, or run **Deploy CloudPulse to GitHub Pages** from the **Actions** tab.
4. Open the published URL shown in the workflow run or in **Settings → Pages**.

With the API URL left blank, GitHub Pages runs the interactive demo using sample data stored in browser local storage. For persistent AWS-backed incidents, deploy the SAM stack and configure `frontend/config.js` as described below.

## Deploy to AWS

Prerequisites: AWS CLI, AWS SAM CLI, and an AWS account with CLI credentials configured.

```powershell
sam build
sam deploy --guided
```

Copy the `ApiUrl`, `WebsiteBucketName`, and `WebsiteUrl` outputs. Set the API URL in `frontend/config.js`, then:

```powershell
aws s3 sync frontend s3://YOUR-WEBSITE-BUCKET --delete
aws cloudfront create-invalidation --distribution-id YOUR-DISTRIBUTION-ID --paths "/*"
```

The CloudFront distribution ID can be found in the AWS Console or by listing distributions.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Service health |
| GET | `/incidents` | List incidents |
| POST | `/incidents` | Create an incident |
| PATCH | `/incidents/{id}` | Change incident status |
| DELETE | `/incidents/{id}` | Delete an incident |

## Security

- The frontend is delivered by CloudFront over HTTPS.
- S3 blocks public access; CloudFront reads objects using origin access control.
- DynamoDB has point-in-time recovery enabled.
- Lambda uses a resource-scoped DynamoDB IAM policy.
- API input is validated and CORS is explicitly configured.

## Verification

1. Open the CloudFront website.
2. Confirm the demo loads.
3. Create a critical incident.
4. Advance it from open to investigating to resolved.
5. Refresh and confirm DynamoDB persisted the status.
6. Delete the incident and confirm it disappears.
7. Open CloudWatch logs to demonstrate request telemetry.
