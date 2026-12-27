-- Phase 1: Multi-Tenant Shopify-Style Theme Store & Visual Customizer Engine

CREATE TABLE IF NOT EXISTS templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(160) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL,
  layout_style VARCHAR(60) NOT NULL DEFAULT 'Editorial',
  color_scheme VARCHAR(40) NOT NULL DEFAULT 'Light',
  source_repo VARCHAR(300) NOT NULL DEFAULT 'vendora/open-templates',
  license VARCHAR(60) NOT NULL DEFAULT 'MIT',
  thumbnail_desktop_url TEXT,
  thumbnail_mobile_url TEXT,
  storage_path TEXT NOT NULL,
  default_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_templates_category ON templates (category);
CREATE INDEX IF NOT EXISTS idx_templates_active_created ON templates (is_active, created_at DESC);

CREATE TABLE IF NOT EXISTS tenant_themes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
  name VARCHAR(200) NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  custom_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_css TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenant_themes_tenant ON tenant_themes (tenant_id, updated_at DESC);
-- Enforce strictly at most 1 published theme per tenant at database level
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_themes_one_published
  ON tenant_themes (tenant_id)
  WHERE is_published = TRUE;

CREATE TABLE IF NOT EXISTS tenant_theme_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  tenant_theme_id UUID NOT NULL REFERENCES tenant_themes(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  label VARCHAR(160) NOT NULL DEFAULT 'Autosave',
  custom_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  custom_css TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenant_theme_versions_lookup
  ON tenant_theme_versions (tenant_id, tenant_theme_id, version_number DESC);
