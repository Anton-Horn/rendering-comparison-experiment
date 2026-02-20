#!/bin/bash
set -e

echo "Starting build-time API service..."

cd /api
bun run src/index.ts &
API_PID=$!

# Wait for the API to be ready.
echo "Waiting for API health check..."
for i in {1..30}; do
  if curl -f http://localhost:3001/healthz > /dev/null 2>&1; then
    echo "OK: API is ready"
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "ERROR: API failed to start within 30 seconds"
    kill "$API_PID" || true
    exit 1
  fi
  sleep 1
done

echo "Building Next.js application..."
cd /app
export API_URL=http://localhost:3001
bun run build

echo "Stopping build-time API..."
kill "$API_PID" || true

echo "OK: Build complete with SSG data from API"
