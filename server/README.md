# BetterBackups Server

Backend API server for BetterBackups - a cost-optimized cloud backup wrapper.

## Features

- ✅ Clerk authentication integration
- ✅ AWS KMS for user-specific secret management
- ✅ PostgreSQL database with Drizzle ORM
- ✅ Comprehensive API validation with Zod
- ✅ Structured logging with Pino
- ✅ Rate limiting and security middleware
- ✅ Error handling and fault tolerance
- ✅ Idempotency support
- ✅ Retry logic with exponential backoff

## Setup

1. Install dependencies:
```bash
npm install
```

2. Copy environment variables:
```bash
cp .env.example .env
```

3. Configure your environment variables in `.env`:
   - Clerk keys from your Clerk dashboard
   - AWS credentials for KMS
   - PostgreSQL connection string
   - JWT secret (at least 32 characters)

4. Run database migrations:
```bash
# TODO: Add migration commands
```

5. Start the server:
```bash
npm run dev
```

## API Endpoints

### Health Check
- `GET /health` - Health check endpoint

### Onboarding
- `POST /api/v1/onboarding` - Complete onboarding

### Dashboard
- `GET /api/v1/dashboard` - Get dashboard statistics

### Backups
- `GET /api/v1/backups` - List backups
- `GET /api/v1/backups/:id` - Get backup by ID
- `POST /api/v1/backups` - Create new backup
- `POST /api/v1/backups/:id/restore` - Initiate restore

### Settings
- `GET /api/v1/settings` - Get user settings
- `PATCH /api/v1/settings` - Update user settings

## Authentication

All API endpoints (except `/health`) require authentication via Clerk. Include the token in the Authorization header:

```
Authorization: Bearer <clerk_session_token>
```

## KMS Integration

The server uses AWS KMS to manage user-specific secrets. Each user gets their own encryption key, and secrets are stored in AWS Secrets Manager encrypted with that key.

## Development

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run type-check` - Type check without building

