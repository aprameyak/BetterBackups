# Setup Guide

## Prerequisites

1. Node.js 18+ and npm
2. PostgreSQL database
3. Clerk account (for authentication)
4. AWS account (for KMS and Secrets Manager)

## Quick Start

### 1. Backend Setup

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` with your configuration:
- Clerk keys from [Clerk Dashboard](https://dashboard.clerk.com)
- AWS credentials for KMS
- PostgreSQL connection string
- JWT secret (generate a random 32+ character string)

### 2. Database Setup

```bash
# Install Drizzle CLI globally (optional)
npm install -g drizzle-kit

# Generate migrations
cd server
npx drizzle-kit generate

# Run migrations (adjust connection string)
npx drizzle-kit push
```

Or manually create the database and run the SQL from the schema.

### 3. Frontend Setup

```bash
# From project root
npm install
cp .env.example .env
```

Edit `.env`:
- `VITE_API_BASE_URL` - Backend API URL (default: http://localhost:3001/api/v1)
- `VITE_CLERK_PUBLISHABLE_KEY` - From Clerk Dashboard

### 4. Start Development Servers

**Terminal 1 - Backend:**
```bash
cd server
npm run dev
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

## Environment Variables

### Backend (`server/.env`)

```bash
# Required
NODE_ENV=development
PORT=3001
CLERK_SECRET_KEY=sk_test_...
CLERK_PUBLISHABLE_KEY=pk_test_...
DATABASE_URL=postgresql://user:password@localhost:5432/betterbackups
JWT_SECRET=your-super-secret-jwt-key-at-least-32-characters-long

# AWS (Required for KMS)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key

# Optional
AWS_KMS_KEY_ID=optional_default_key_id
CLERK_WEBHOOK_SECRET=whsec_...
API_VERSION=v1
API_PREFIX=/api
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
LOG_LEVEL=info
EXTERNAL_API_TIMEOUT_MS=30000
EXTERNAL_API_RETRY_ATTEMPTS=3
```

### Frontend (`.env`)

```bash
VITE_API_BASE_URL=http://localhost:3001/api/v1
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

## AWS Setup

### 1. Create IAM User

Create an IAM user with permissions for:
- KMS: CreateKey, DescribeKey, Encrypt, Decrypt
- Secrets Manager: CreateSecret, GetSecretValue, PutSecretValue

### 2. Create KMS Key (Optional)

If you want a default key for all users, create a KMS key and set `AWS_KMS_KEY_ID`. Otherwise, keys will be created per user automatically.

## Clerk Setup

1. Create a Clerk application at https://dashboard.clerk.com
2. Get your API keys:
   - Publishable Key (for frontend)
   - Secret Key (for backend)
3. Configure allowed origins in Clerk dashboard

## Database Schema

The application uses the following tables:
- `users` - User settings and preferences
- `backups` - Backup records
- `restores` - Restore operations
- `user_secrets` - Metadata for encrypted secrets
- `idempotency_keys` - Idempotency tracking

See `server/src/db/schema.ts` for full schema.

## Testing

1. Start both servers
2. Open http://localhost:5173 (or your Vite port)
3. Sign in with Clerk
4. Complete onboarding
5. Test backup creation and restore

## Troubleshooting

### Backend won't start
- Check all required env vars are set
- Verify database connection
- Check AWS credentials are valid

### Frontend can't connect to API
- Verify `VITE_API_BASE_URL` matches backend
- Check CORS settings
- Ensure backend is running

### Authentication fails
- Verify Clerk keys are correct
- Check token is being sent in requests
- Review Clerk dashboard for errors

### KMS errors
- Verify AWS credentials
- Check IAM permissions
- Ensure region is correct

## Production Deployment

1. Set `NODE_ENV=production`
2. Use strong JWT secret
3. Configure CORS origins properly
4. Set up proper database backups
5. Configure AWS KMS with proper key policies
6. Set up monitoring and logging
7. Use environment-specific secrets

