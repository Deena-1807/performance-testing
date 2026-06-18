# Playwright Setup and Deployment Guide

This guide walks you through setting up and running the Playwright-based Siebel automation service.

## Prerequisites

- Node.js 18+ (LTS)
- npm or yarn
- Git
- Siebel URL access
- Siebel credentials (username/password)
- A machine to run the service (Windows, Mac, or Linux)

## Step 1: Clone and Install

```bash
cd /workspaces/performance-testing

# Install dependencies
npm install
```

## Step 2: Configure Environment Variables

Create a `.env` file in the root directory:

```bash
cp .env.example .env
```

Edit `.env` with your Siebel details:

```
# Service
PORT=3000
NODE_ENV=production

# Siebel
SIEBEL_URL=https://siebel-pt1-care.appc.tpgtelecom.com.au/siebel/app/care/enu
SIEBEL_USERNAME=CARE0001
SIEBEL_PASSWORD=your_password_here

# Playwright
PLAYWRIGHT_HEADLESS=true
PLAYWRIGHT_TIMEOUT=30000
PLAYWRIGHT_SLOWMO=0

# API Security (optional)
API_KEY=your_secret_api_key

# Logging
LOG_LEVEL=info
```

**Important**: Never commit `.env` to version control. It's already in `.gitignore`.

## Step 3: Build the Project

```bash
npm run build
```

Output will be in `dist/` directory.

## Step 4: Test Locally

Before starting the service, test the automation standalone:

```bash
npm run test
```

This will:
1. Launch a browser (headed mode, so you can see it)
2. Log into Siebel
3. Navigate to Connect Postpay
4. Fill in test data
5. Print the result to console

If you see `"status": "Success"`, the automation is working.

## Step 5: Start the Service

```bash
npm run start
```

You should see:
```
Server running on port 3000
API endpoint: POST http://localhost:3000/siebel/connect-postpay
Health check: GET http://localhost:3000/health
```

## Step 6: Test the API Endpoint

In a new terminal, test the API:

```bash
curl -X POST http://localhost:3000/siebel/connect-postay \
  -H "Content-Type: application/json" \
  -d '{
    "requestId": "RQ-manual-test",
    "firstName": "John",
    "lastName": "Doe",
    "dob": "15/06/1985",
    "contactNumber": "64112345678",
    "emailAddress": "john@example.com"
  }'
```

Expected success response:
```json
{
  "requestId": "RQ-manual-test",
  "status": "Success",
  "code": "200",
  "message": "Connect Postpay submitted successfully",
  "transactionId": "TXN12345678",
  "failedStep": "",
  "timestamp": "2026-06-16T10:15:30Z"
}
```

## Step 7: Production Deployment

### Option A: Docker (Recommended)

Create `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY dist dist/

EXPOSE 3000

CMD ["node", "dist/api-service.js"]
```

Build and run:

```bash
docker build -t siebel-automation:latest .
docker run -p 3000:3000 --env-file .env siebel-automation:latest
```

### Option B: Windows Service (Using NSSM)

1. Download NSSM: https://nssm.cc/download
2. Extract and run (as admin):

```cmd
nssm install SiebelAutomation "C:\Program Files\nodejs\node.exe" "C:\path\to\dist\api-service.js"
nssm set SiebelAutomation AppDirectory "C:\path\to\project"
nssm set SiebelAutomation AppEnvironmentExtra NODE_ENV=production
nssm start SiebelAutomation
```

### Option C: Linux Systemd Service

Create `/etc/systemd/system/siebel-automation.service`:

```ini
[Unit]
Description=Siebel Connect Postpay Automation Service
After=network.target

[Service]
Type=simple
User=siebel
WorkingDirectory=/opt/siebel-automation
ExecStart=/usr/bin/node /opt/siebel-automation/dist/api-service.js
Restart=on-failure
RestartSec=10
StandardOutput=journal
StandardError=journal
EnvironmentFile=/opt/siebel-automation/.env

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl enable siebel-automation
sudo systemctl start siebel-automation
sudo systemctl status siebel-automation
```

## Step 8: Production Security

1. **Reverse Proxy (Nginx)**

```nginx
server {
    listen 80;
    server_name automation.yourcompany.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header X-API-Key $http_x_api_key;
    }
}
```

2. **HTTPS with Let's Encrypt**

```bash
sudo certbot certonly --nginx -d automation.yourcompany.com
```

3. **API Key Protection**

Set strong `API_KEY` in `.env` and require it in all requests:

```bash
curl -X POST https://automation.yourcompany.com/siebel/connect-postpay \
  -H "X-API-Key: your_secret_api_key" \
  -H "Content-Type: application/json" \
  -d '{ ... }'
```

4. **Credentials in Vault**

Store `SIEBEL_USERNAME` and `SIEBEL_PASSWORD` in Azure Key Vault or HashiCorp Vault instead of `.env`.

## Step 9: Monitoring and Logs

View logs:

```bash
# Docker
docker logs -f <container_id>

# Systemd
sudo journalctl -u siebel-automation -f

# PM2 (if used)
pm2 logs siebel-automation
```

Set up alerts for:
- Service down
- High error rate
- Slow requests (> 2 minutes)

## Troubleshooting

| Issue | Solution |
|---|---|
| Port 3000 in use | Change `PORT` in `.env` or kill process: `lsof -i :3000` |
| Browser not launching | Install Playwright browsers: `npx playwright install` |
| Siebel login fails | Check credentials, verify Siebel URL is accessible |
| Timeout errors | Increase `PLAYWRIGHT_TIMEOUT` in `.env` |
| Selectors not matching | Run with `PLAYWRIGHT_HEADLESS=false` to see browser and debug selectors |

## Scaling

For high volume, use:
- Load balancer (nginx, HAProxy)
- Multiple service instances
- Message queue (RabbitMQ, Azure Service Bus)
- Container orchestration (Kubernetes)

## Next: Integrate with Cloud Flow

Once service is running and tested, update the cloud flow to call this API endpoint instead of PAD.

See [docs/cloud-flow-playwright-integration.md](docs/cloud-flow-playwright-integration.md) for cloud flow integration steps.
