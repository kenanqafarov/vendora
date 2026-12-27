# Vendora — Multi-Tenant Commerce & Heavy ERP/WMS Platform (2026 Admin UI)

Vendora combines a **2026 "new look" Admin Command Center** (dark collapsible sidebar, floating `Vendora AI` assistant dock, token-driven `--p-*` design system, Rollouts A/B testing, VendoraQL Analytics & 3D Live View) with a **Heavy-Duty ERP Warehouse Management System (WMS)** and **Multi-Tenant Self-Serve Storefronts**.

## Full Docker Setup (Recommended)

Run PostgreSQL, API (with automatic DB migration & demo seed), and Web with a single command:

```bash
cp .env.example .env
# (Optional) Set OPENROUTER_API_KEY in .env for Vendora AI Assistant
docker compose up -d --build
```

To stop everything:

```bash
docker compose down
```

## Local Development (Without Docker for API/Web)

```bash
pnpm install
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
pnpm dev
```

## URLs & Demo Credentials

- **Admin Panel:** `http://localhost:3000/login`
  - **Demo PetCare AZ:** `owner@demopetcare.az` / `Vendora123!`
  - **UrbanWear Baku:** `owner@urbanwear.az` / `Vendora123!`
- **Self-Serve Store Registration:** `http://localhost:3000/register`
- **Public Storefronts:** `http://localhost:3000/s/demo-petcare` | `http://localhost:3000/s/urbanwear`
- **Backend API Health:** `http://localhost:4000/health`
