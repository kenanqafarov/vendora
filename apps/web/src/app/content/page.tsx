"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Database, FileImage, GripVertical, ListTree, Newspaper, Plus } from "lucide-react";
import { ErpShell } from "@/components/erp-shell";
import { Badge, Button, Card, IndexTable, Toast } from "@/components/ui/primitives";

const METAOBJECTS = [
  {
    id: "mo-1",
    name: "Nutritional Lab Certificate",
    type: "lab_certificate",
    fields: "batch_number, ph_level, mineral_composition, pdf_url",
    entries: 8,
  },
  {
    id: "mo-2",
    name: "Distributor Partner Badge",
    type: "partner_location",
    fields: "store_name, city, map_coordinates, phone",
    entries: 14,
  },
];

const FILES = [
  { id: "f-1", name: "hero-banner-autumn-2026.webp", size: "184 KB", kind: "WEBP Image", refs: "Online Store Hero" },
  { id: "f-2", name: "product-pack-200ml.avif", size: "92 KB", kind: "AVIF Image", refs: "2 products" },
  { id: "f-3", name: "b2b-wholesale-catalog-2026.pdf", size: "1.2 MB", kind: "PDF Document", refs: "B2B Portal" },
];

function ContentView() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? "metaobjects";
  const [toast, setToast] = useState<string | null>(null);

  return (
    <ErpShell
      title={
        view === "files"
          ? "Files"
          : view === "menus"
            ? "Menus"
            : view === "blogs"
              ? "Blog posts"
              : "Metaobjects"
      }
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setToast("Content schema manager opened")}>
            Manage
          </Button>
          <Button size="sm" onClick={() => setToast("New content entry created")}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add definition</span>
          </Button>
        </div>
      }
    >
      {view === "files" ? (
        <IndexTable
          columns={[
            {
              key: "name",
              header: "File",
              render: (f) => (
                <div className="flex items-center gap-2">
                  <FileImage className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium-p font-mono">{f.name}</span>
                </div>
              ),
            },
            { key: "kind", header: "Format", render: (f) => <Badge>{f.kind}</Badge> },
            { key: "size", header: "Size", align: "right", render: (f) => f.size },
            { key: "ref", header: "Used in", render: (f) => f.refs },
          ]}
          rows={FILES}
        />
      ) : view === "menus" ? (
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <ListTree className="h-4 w-4" />
            <h2 className="heading-sm">Main Storefront Navigation Tree</h2>
          </div>
          <div className="space-y-1.5">
            {[
              { label: "Home", url: "/" },
              { label: "Catalog (All Products)", url: "/catalog" },
              { label: "B2B Wholesale Inquiry", url: "/wholesale" },
              { label: "WhatsApp Direct Order", url: "https://wa.me/" },
            ].map((item) => (
              <div
                key={item.label}
                className="body-md flex items-center justify-between rounded-xl border border-border bg-muted px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium-p">{item.label}</span>
                </div>
                <span className="body-xs font-mono text-muted-foreground">
                  {item.url}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ) : view === "blogs" ? (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Newspaper className="h-4 w-4" />
              <div>
                <p className="heading-xs">
                  Why Clean Hydration Matters for Daily Pet Care
                </p>
                <p className="body-sm text-muted-foreground">
                  Published · SEO handle: /blogs/news/clean-hydration-guide
                </p>
              </div>
            </div>
            <Badge tone="success">Visible</Badge>
          </div>
        </Card>
      ) : (
        <>
          {/* 2026 Asymmetric Bento Summary Grid (Left 2x2 Status Cards + Right Recent Entries) */}
          <div className="mb-4 grid gap-4 lg:grid-cols-12">
            <div className="grid grid-cols-2 gap-4 lg:col-span-6">
              <Card className="p-4">
                <p className="body-sm font-semibold-p">Available on storefront</p>
                <p className="body-sm mt-1 text-muted-foreground">22 entries</p>
              </Card>
              <Card className="p-4">
                <p className="body-sm font-semibold-p">Web pages</p>
                <p className="body-sm mt-1 text-muted-foreground">4 entries</p>
              </Card>
              <Card className="p-4">
                <p className="body-sm font-semibold-p">Active</p>
                <p className="body-sm mt-1 text-muted-foreground">22 entries</p>
              </Card>
              <Card className="p-4">
                <p className="body-sm font-semibold-p">Draft</p>
                <p className="body-sm mt-1 text-muted-foreground">0 entries</p>
              </Card>
            </div>

            <Card className="flex flex-col justify-between p-4 lg:col-span-6">
              <div>
                <p className="body-sm font-semibold-p mb-3">Recent entries</p>
                <div className="body-sm space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span>Delivery countries (AZ / TR / GE)</span>
                    <span className="text-muted-foreground">Knowledge Base Facts</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Privacy &amp; Return Policy</span>
                    <span className="text-muted-foreground">Knowledge Base Facts</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Batch 2026-A Lab Certificate</span>
                    <span className="text-muted-foreground">Lab Certificate</span>
                  </div>
                </div>
              </div>
              <p className="body-xs font-semibold-p mt-4 text-foreground">
                View all 22 entries
              </p>
            </Card>
          </div>

          <IndexTable
            columns={[
              {
                key: "name",
                header: "Metaobject Definition",
                render: (m) => (
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold-p">{m.name}</span>
                  </div>
                ),
              },
              {
                key: "type",
                header: "Type handle",
                render: (m) => <span className="body-sm font-mono">{m.type}</span>,
              },
              { key: "fields", header: "Schema fields", render: (m) => m.fields },
              {
                key: "entries",
                header: "Entries",
                align: "right",
                render: (m) => <Badge tone="info">{m.entries} records</Badge>,
              },
            ]}
            rows={METAOBJECTS}
          />
        </>
      )}
      <Toast message={toast} onClose={() => setToast(null)} />
    </ErpShell>
  );
}

export default function ContentPage() {
  return (
    <Suspense fallback={<div className="body-sm p-6">Loading content...</div>}>
      <ContentView />
    </Suspense>
  );
}
