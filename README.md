# BetterBackups

A cost-optimized cloud backup wrapper that makes enterprise-level storage optimizations accessible to individual users and small teams.

## What It Does

BetterBackups is a **CRUD abstraction layer** over cloud object storage that:
- Provides a unified API for multiple cloud providers (AWS S3, GCP, Azure, DigitalOcean, Backblaze, Wasabi)
- Automatically optimizes costs through intelligent storage class selection
- Applies enterprise patterns (server-side copy, streaming, lifecycle management)
- Lets users bring their own cloud credentials
- Routes operations to the cheapest provider based on user preferences

## Architecture

```
User Intent (store/retrieve data cheaply)
  → Unified CRUD API
    → Cost-aware Policy Engine
      → Provider Selection (user-chosen)
        → Storage Adapter (AWS | GCP | Azure | etc.)
          → Native Cloud SDK
```

## Tech Stack

**Frontend:**
- React + Vite
- TypeScript
- Tailwind CSS
- Clerk (Authentication)

**Backend:**
- Express.js + TypeScript
- PostgreSQL + Drizzle ORM
- Multi-cloud storage adapters
- Policy engine for cost optimization
- AES-256-GCM encryption for credentials

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL database
- Clerk account (for authentication)

### Backend Setup

```bash
cd server
npm install
cp .env.example .env
# Edit .env with your configuration
npm run dev
```

### Frontend Setup

```bash
npm install
cp .env.example .env
# Edit .env with your configuration
npm run dev
```

## Environment Variables

See `PRODUCTION_STATUS.md` for detailed configuration.

**Required:**
- `CLERK_SECRET_KEY` - Clerk authentication
- `CLERK_PUBLISHABLE_KEY` - Clerk authentication
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - At least 32 characters
- `ENCRYPTION_KEY` - At least 32 characters (for encrypting user credentials)

**Optional:**
- `ALLOWED_ORIGINS` - Comma-separated list for CORS (required in production)
- `RATE_LIMIT_WINDOW_MS` - Rate limit window (default: 15 minutes)
- `RATE_LIMIT_MAX_REQUESTS` - Max requests per window (default: 100)

## API Endpoints

### Storage (CRUD Operations)
- `PUT /api/v1/storage/:provider/:key` - Store object
- `GET /api/v1/storage/:provider/:key` - Retrieve object
- `LIST /api/v1/storage/:provider` - List objects
- `DELETE /api/v1/storage/:provider/:key` - Delete object
- `HEAD /api/v1/storage/:provider/:key` - Get metadata
- `POST /api/v1/storage/:provider/:sourceKey/copy/:destKey` - Server-side copy

### Credentials
- `POST /api/v1/credentials/cloud` - Store cloud provider credentials
- `GET /api/v1/credentials/cloud` - List configured providers
- `GET /api/v1/credentials/providers` - List available providers with pricing
- `DELETE /api/v1/credentials/cloud/:provider` - Remove credentials

### Other
- `GET /health` - Health check
- `POST /api/v1/onboarding` - Complete onboarding
- `GET /api/v1/dashboard` - Dashboard statistics
- `GET /api/v1/backups` - List backups
- `POST /api/v1/backups` - Create backup

## Supported Cloud Providers

- **AWS S3** - $0.023/GB/month (Standard)
- **Google Cloud Storage** - $0.020/GB/month (Standard)
- **Azure Blob Storage** - $0.018/GB/month (Hot)
- **DigitalOcean Spaces** - $0.020/GB/month
- **Backblaze B2** - $0.005/GB/month (cheapest!)
- **Wasabi** - $0.006/GB/month (no egress fees)

## Production Readiness

**Status: 🟡 NOT PRODUCTION READY**

See `PRODUCTION_STATUS.md` for detailed analysis.

**Critical Issues:**
- ❌ No database migrations
- ❌ No tests
- ❌ No monitoring/metrics
- ❌ Background workers missing

**Estimated Time to Production: 2-3 days**

## Documentation

- `PRODUCTION_STATUS.md` - Detailed production readiness analysis
- `MULTI_CLOUD_SUPPORT.md` - Multi-cloud architecture documentation
- `PRODUCTION_READINESS.md` - Quick checklist

## License

[Your License Here]
