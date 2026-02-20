# Web Rendering Strategies Experiment

Automated Lighthouse measurement pipeline comparing four Next.js rendering strategies under controlled network conditions.

| Variant | Rendering | Framework |
|---------|-----------|-----------|
| RSC Hybrid | React Server Components | Next.js 14 App Router |
| Classic SSR | Server-Side Rendering | Next.js 14 Pages Router |
| SSG/ISR | Static Generation + Incremental Revalidation | Next.js 14 Pages Router |
| CSR | Client-Side Rendering | Next.js 14 Pages Router |

All variants render an identical product listing page (200 products, search, sort, filter, pagination) served through a shared Bun API backend and Nginx reverse proxy.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) & Docker Compose
- [Bun](https://bun.sh) >= 1.0
- Python >= 3.12 (for analysis)
- [Terraform](https://www.terraform.io/) >= 1.0 (remote deployment only)
- Hetzner Cloud API token (remote deployment only)

## Project Structure

```
apps/
  api/                # Shared REST API (Bun)
  frontend-rsc/       # Next.js App Router (RSC)
  frontend-ssr/       # Next.js Pages Router (SSR)
  frontend-isr/       # Next.js Pages Router (ISR)
  frontend-csr/       # Next.js Pages Router (CSR)
infrastructure/
  docker-compose.yml  # Service stack (5 apps + Nginx)
  nginx/              # Reverse proxy config
  terraform/          # Hetzner Cloud provisioning (two-server setup)
scripts/
  pipeline/
    lighthouse/       # Measurement runner (TypeScript)
    analysis/         # Statistical analysis (Python)
  deploy/             # Remote deployment & measurement
results/
  lighthouse/
    raw/              # JSON measurement files
    processed/        # CSV exports
    charts/           # PNG visualizations
```

## Local Setup

### 1. Install dependencies

```bash
bun install
```

Chrome for Testing is downloaded automatically via Puppeteer (~170 MB on first install).

### 2. Start services

```bash
cd infrastructure && docker compose up -d
```

Verify all services are healthy:

```bash
curl http://localhost/nginx-health
curl http://localhost/api/healthz
curl http://localhost/rsc/products/ | head
curl http://localhost/ssr/products/ | head
curl http://localhost/isr/products/ | head
curl http://localhost/csr/products/ | head
```

### 3. Set up Python environment

```bash
cd scripts/pipeline/analysis
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Running Measurements

### Full local pipeline (measure + analyze)

```bash
bun run pipeline:local
```

This runs 30 measurement runs per variant across three network profiles (desktop, mobile-4g, mobile-3g), then runs statistical analysis and generates charts.

### Measurement only

```bash
# Default: 30 runs, 2 warmup, all networks
bun run pipeline:lighthouse:measure

# Quick test
RUNS=5 WARMUP_RUNS=1 NETWORKS=desktop bun run pipeline:lighthouse:measure
```

### Analysis only

```bash
bun run analyze
```

### ISR state measurements

Measures ISR cache behavior (fresh, stale, miss):

```bash
bun run pipeline:isr-states
```

### Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `RUNS` | 30 | Measurement runs per variant per network |
| `WARMUP_RUNS` | 2 | Warmup runs (discarded) |
| `NETWORKS` | `desktop,mobile-4g,mobile-3g` | Network profiles to test |
| `SERVER_URL` | `http://localhost` | Target server URL |
| `ISR_RUNS` | 10 | Runs per ISR state |
| `ISR_REVALIDATE` | 60 | ISR revalidation interval (seconds) |

## Remote Deployment (Hetzner Cloud)

The remote setup uses two servers:
- **Measurement server** (Helsinki): Runs Lighthouse, public SSH access
- **Application server** (Nuremberg): Runs the app stack, private network only (10.0.1.2)

### 1. Provision infrastructure

```bash
cd infrastructure/terraform
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars: hcloud_token, ssh_public_key_path, allowed_ssh_ips
```

### 2. Deploy and run measurements

```bash
# Provision + deploy in one step
bun run scripts/deploy/deploy.ts

# Run measurements on remote server
bun run pipeline:remote

# Run ISR state measurements on remote
bun run scripts/deploy/measure-isr-states-remote.ts
```

### 3. Tear down

```bash
cd infrastructure/terraform && terraform destroy
```

## Output

### Metrics collected

- TTFB, FCP, LCP, TTI, TBT, CLS, Speed Index
- Lighthouse Performance Score, SEO Score
- Transfer sizes (HTML, JS, CSS)
- Bundle sizes per variant

### Generated files

| File | Description |
|------|-------------|
| `results/lighthouse/raw/*.json` | Raw Lighthouse measurements |
| `results/lighthouse/processed/results.csv` | Aggregated statistics per variant/metric/network |
| `results/lighthouse/processed/pairwise.csv` | Pairwise statistical comparisons |
| `results/lighthouse/processed/transfer-sizes.csv` | Transfer size breakdown |
| `results/lighthouse/processed/bundle-sizes.csv` | JS/CSS bundle analysis |
| `results/lighthouse/processed/isr-states.csv` | ISR cache state statistics |
| `results/lighthouse/charts/*.png` | Visualization charts |
