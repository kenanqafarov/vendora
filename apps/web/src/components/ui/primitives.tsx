"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import {
  AlertCircle,
  ArrowUpDown,
  Columns,
  Filter,
  Rows3,
  Search,
  X,
} from "lucide-react";
import { toast as sonnerToast } from "sonner";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "./button";
import { Checkbox } from "./checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./dialog";
import { Label } from "./label";
import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ShadcnSelect,
} from "./select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table";
import { Tabs, TabsList, TabsTrigger } from "./tabs";

export { Button, buttonVariants, Label };

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "body-md h-9 w-full rounded-xl border border-border bg-card px-3 text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus:border-ring focus:outline-2 focus:outline-offset-0 focus:outline-ring",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "body-sm w-full rounded-xl border border-border bg-card p-3 text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus:border-ring focus:outline-2 focus:outline-offset-0 focus:outline-ring",
        className
      )}
      {...props}
    />
  );
}

const EMPTY_SENTINEL = "__vendora_empty__";

export function Select({
  className,
  value,
  defaultValue,
  onChange,
  disabled,
  children,
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options: Array<{ value: string; label: ReactNode; disabled?: boolean }> = [];

  const collect = (node: ReactNode) => {
    Children.forEach(node, (child) => {
      if (!isValidElement(child)) return;
      const el = child as ReactElement<{
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      }>;
      if (el.type === "option") {
        const rawVal =
          el.props.value !== undefined
            ? String(el.props.value)
            : typeof el.props.children === "string"
              ? el.props.children
              : "";
        options.push({
          value: rawVal,
          label: el.props.children,
          disabled: el.props.disabled,
        });
      } else if (el.props?.children) {
        collect(el.props.children);
      }
    });
  };
  collect(children);

  const currentVal =
    value !== undefined
      ? String(value) === ""
        ? EMPTY_SENTINEL
        : String(value)
      : defaultValue !== undefined
        ? String(defaultValue) === ""
          ? EMPTY_SENTINEL
          : String(defaultValue)
        : undefined;

  return (
    <ShadcnSelect
      value={currentVal}
      disabled={disabled}
      onValueChange={(nextVal) => {
        const decoded = nextVal === EMPTY_SENTINEL ? "" : nextVal;
        onChange?.({
          target: { value: decoded },
          currentTarget: { value: decoded },
        } as ChangeEvent<HTMLSelectElement>);
      }}
    >
      <SelectTrigger className={className}>
        <SelectValue placeholder="Select..." />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt, idx) => (
          <SelectItem
            key={`${opt.value}-${idx}`}
            value={opt.value === "" ? EMPTY_SENTINEL : opt.value}
            disabled={opt.disabled}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </ShadcnSelect>
  );
}

export function ColorPickerInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="color"
      className={cn(
        "h-8 w-10 cursor-pointer rounded-md border border-border bg-card p-0.5",
        className
      )}
      {...props}
    />
  );
}

export function RangeSlider({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="range"
      className={cn("w-40 cursor-pointer accent-primary", className)}
      {...props}
    />
  );
}

export function FileInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="file"
      className={cn("body-sm block w-full text-foreground", className)}
      {...props}
    />
  );
}

export function Skeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-muted",
        className
      )}
    />
  );
}

export function EmptyState({
  icon: IconComp,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {IconComp && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
          <IconComp className="h-5 w-5" strokeWidth={1.75} />
        </div>
      )}
      <p className="heading-md text-foreground">{title}</p>
      <p className="body-sm mt-1 max-w-md text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Kbd({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "body-xs rounded bg-muted px-1.5 py-0.5 font-mono text-muted-foreground",
        className
      )}
    >
      {children}
    </kbd>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "polaris-card-shadow rounded-2xl border border-border bg-card text-card-foreground",
        className
      )}
    >
      {children}
    </div>
  );
}

export type BadgeTone =
  | "neutral"
  | "success"
  | "warning"
  | "caution"
  | "danger"
  | "critical"
  | "info"
  | "magic";

export function Badge({
  children,
  tone = "neutral",
  progress,
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  progress?: "incomplete" | "partial" | "complete";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "body-xs font-medium-p inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5",
        tone === "neutral" && "bg-muted text-foreground",
        tone === "success" && "bg-success-subtle text-success-subtle-foreground",
        tone === "warning" && "bg-warning-subtle text-warning-subtle-foreground",
        tone === "caution" && "bg-caution-subtle text-caution-subtle-foreground",
        (tone === "danger" || tone === "critical") &&
          "bg-critical-subtle text-critical-subtle-foreground",
        tone === "info" && "bg-info-subtle text-info-subtle-foreground",
        tone === "magic" && "bg-magic-subtle text-magic-subtle-foreground",
        className
      )}
    >
      {progress && (
        <span
          className={cn(
            "inline-block h-2 w-2 rounded-full border border-current",
            progress === "complete" && "bg-current"
          )}
        />
      )}
      {children}
    </span>
  );
}

export function Banner({
  title,
  tone = "info",
  children,
  onDismiss,
}: {
  title: string;
  tone?: "info" | "success" | "warning" | "critical";
  children?: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="status"
      className={cn(
        "body-md flex items-start justify-between gap-3 rounded-lg border px-4 py-3",
        tone === "info" && "border-info bg-info-subtle text-info-subtle-foreground",
        tone === "success" &&
          "border-success bg-success-subtle text-success-subtle-foreground",
        tone === "warning" &&
          "border-warning bg-warning-subtle text-warning-subtle-foreground",
        tone === "critical" &&
          "border-destructive bg-critical-subtle text-critical-subtle-foreground"
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
        <div>
          <p className="font-semibold-p">{title}</p>
          {children && <div className="body-sm mt-0.5">{children}</div>}
        </div>
      </div>
      {onDismiss && (
        <Button size="slim" variant="ghost" onClick={onDismiss}>
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

export function ContextualSaveBar({
  dirty,
  saving,
  onDiscard,
  onSave,
}: {
  dirty: boolean;
  saving?: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  if (!dirty) return null;
  return (
    <div className="polaris-popover-shadow sticky top-0 z-40 mb-4 flex items-center justify-between rounded-lg border border-sidebar-border bg-sidebar px-4 py-2.5 text-sidebar-foreground">
      <div className="body-md font-medium-p flex items-center gap-2">
        <AlertCircle className="h-4 w-4 text-warning" />
        <span>Unsaved changes</span>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" onClick={onDiscard}>
          Discard
        </Button>
        <Button size="sm" variant="primary" onClick={onSave} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  );
}

export function Toast({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    sonnerToast(message, {
      id: "vendora-global-toast",
      onAutoClose: onClose,
      onDismiss: onClose,
    });
  }, [message, onClose]);
  return null;
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="p-5">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export interface IndexTableTab {
  id: string;
  label: string;
  count?: number;
}

export interface IndexTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
}

export function IndexTable<T extends { id: string }>({
  tabs,
  activeTab,
  onTabChange,
  searchPlaceholder = "Search...",
  searchValue,
  onSearchChange,
  columns,
  rows,
  bulkActions,
  emptyTitle = "No records found",
  emptyDescription = "Try changing the filters or search term, or create a new record.",
  onRowClick,
}: {
  tabs?: IndexTableTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  columns: IndexTableColumn<T>[];
  rows: T[];
  bulkActions?: Array<{ label: string; onClick: (selectedIds: string[]) => void }>;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [condensed, setCondensed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const allSelected = rows.length > 0 && selected.size === rows.length;
  const headerChecked: boolean | "indeterminate" = allSelected
    ? true
    : selected.size > 0
      ? "indeterminate"
      : false;

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(rows.map((r) => r.id)));
  };

  const toggleRow = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        {tabs && tabs.length > 0 ? (
          <Tabs value={activeTab} onValueChange={(v) => onTabChange?.(v)}>
            <TabsList>
              {tabs.map((t) => (
                <TabsTrigger key={t.id} value={t.id}>
                  <span>{t.label}</span>
                  {typeof t.count === "number" && (
                    <span className="body-xs ml-1.5 rounded-full bg-border px-1.5">
                      {t.count}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-1.5">
          {(searchOpen || searchValue) && onSearchChange ? (
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                autoFocus
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="body-sm h-7 w-52 rounded-md border border-border-tertiary bg-card pl-8 pr-6 text-foreground focus:border-ring focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  setSearchOpen(false);
                }}
                className="absolute right-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            onSearchChange && (
              <Button
                size="slim"
                variant="outline"
                onClick={() => setSearchOpen(true)}
                title="Search and filter"
              >
                <Search className="h-3.5 w-3.5" />
                <Filter className="h-3.5 w-3.5" />
              </Button>
            )
          )}
          <Button
            size="slim"
            variant="outline"
            onClick={() => setCondensed((v) => !v)}
            title="Toggle density"
          >
            <Rows3 className="h-3.5 w-3.5" />
          </Button>
          <Button size="slim" variant="outline" title="Sort">
            <ArrowUpDown className="h-3.5 w-3.5" />
          </Button>
          <Button size="slim" variant="outline" title="Columns">
            <Columns className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="body-sm flex items-center justify-between border-b border-border bg-muted px-4 py-2">
          <div className="flex items-center gap-3">
            <span className="font-semibold-p">{selected.size} selected</span>
            <Button
              size="slim"
              variant="ghost"
              onClick={() => setSelected(new Set())}
            >
              Clear selection
            </Button>
          </div>
          <div className="flex items-center gap-1.5">
            {bulkActions?.map((action) => (
              <Button
                key={action.label}
                size="slim"
                variant="outline"
                onClick={() => {
                  action.onClick(Array.from(selected));
                  setSelected(new Set());
                }}
              >
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-9">
              <Checkbox
                checked={headerChecked}
                onCheckedChange={toggleAll}
                aria-label="Select all"
              />
            </TableHead>
            {columns.map((c) => (
              <TableHead key={c.key} className={cn(c.align === "right" && "text-right")}>
                {c.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const isSelected = selected.has(row.id);
            return (
              <TableRow
                key={row.id}
                data-state={isSelected ? "selected" : undefined}
                onClick={() => onRowClick?.(row)}
                className={cn(onRowClick && "cursor-pointer", condensed ? "h-8" : "h-10")}
              >
                <TableCell
                  className="w-9"
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleRow(row.id)}
                    aria-label="Select row"
                  />
                </TableCell>
                {columns.map((c) => (
                  <TableCell
                    key={c.key}
                    className={cn(
                      condensed ? "py-1.5" : "py-2.5",
                      c.align === "right" && "text-right tabular-nums"
                    )}
                  >
                    {c.render(row)}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
          {!rows.length && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length + 1} className="px-6 py-12 text-center">
                <p className="heading-md text-foreground">{emptyTitle}</p>
                <p className="body-sm mt-1 text-muted-foreground">{emptyDescription}</p>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  );
}
