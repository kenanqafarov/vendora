-- Phase 1: Wix-Level Visual Website Editor (Versioned JSON SiteDocument Engine)

CREATE TABLE IF NOT EXISTS site_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  tenant_theme_id UUID NOT NULL REFERENCES tenant_themes(id) ON DELETE CASCADE,
  document JSONB NOT NULL,
  version INT NOT NULL DEFAULT 1,
  schema_version INT NOT NULL DEFAULT 1,
  published_version INT,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, tenant_theme_id)
);

CREATE INDEX IF NOT EXISTS idx_site_documents_tenant_updated
  ON site_documents (tenant_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS site_document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  site_document_id UUID NOT NULL REFERENCES site_documents(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  label VARCHAR(160) NOT NULL DEFAULT 'Published snapshot',
  document JSONB NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_doc_versions_lookup
  ON site_document_versions (tenant_id, site_document_id, version_number DESC);

CREATE TABLE IF NOT EXISTS site_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  url TEXT NOT NULL,
  kind VARCHAR(32) NOT NULL DEFAULT 'image',
  folder VARCHAR(120) NOT NULL DEFAULT 'general',
  alt TEXT NOT NULL DEFAULT '',
  width INT,
  height INT,
  size_bytes INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_assets_tenant
  ON site_assets (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS site_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  from_path VARCHAR(255) NOT NULL,
  to_path VARCHAR(255) NOT NULL,
  status_code INT NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, from_path)
);

CREATE TABLE IF NOT EXISTS site_form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  page_id VARCHAR(80),
  form_name VARCHAR(160) NOT NULL DEFAULT 'Contact Form',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_form_submissions_tenant
  ON site_form_submissions (tenant_id, created_at DESC);
