import assert from "node:assert/strict";
import { applyPatches, enablePatches, produceWithPatches } from "immer";
import {
  buildSiteDocumentFromLegacyTheme,
  matchRoute,
  migrateSiteDocument,
  resolveResponsive,
  slugifyAz,
  validateRoute,
} from "../packages/shared/src/index.js";
import { computeSnap, rectsIntersect } from "../apps/web/src/editor/snapping.js";

enablePatches();

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log("Running Vendora Visual Site Editor unit tests...");

test("slugifyAz transliterates Azerbaijani characters cleanly", () => {
  assert.equal(slugifyAz("Haqqımızda"), "haqqimizda");
  assert.equal(slugifyAz("Çatdırılma və Ödəniş Şərtləri"), "catdirilma-ve-odenis-sertleri");
  assert.equal(slugifyAz("Əlaqə & Ünvan"), "elaqe-unvan");
});

test("validateRoute rejects reserved segments and duplicate shapes", () => {
  const pages = [
    { id: "1", route: "/" },
    { id: "2", route: "/haqqimizda" },
    { id: "3", route: "/products/[handle]" },
  ];
  assert.equal(validateRoute("/dashboard", pages).ok, false);
  assert.equal(validateRoute("/api/test", pages).ok, false);
  assert.equal(validateRoute("/haqqimizda", pages).ok, false);
  assert.equal(validateRoute("/products/[slug]", pages).ok, false); // same dynamic shape
  assert.equal(validateRoute("/haqqimizda", pages, "2").ok, true); // self allowed
  assert.equal(validateRoute("/kampaniyalar", pages).ok, true);
});

test("matchRoute matches static and dynamic route parameters", () => {
  assert.deepEqual(matchRoute("/haqqimizda", "/haqqimizda"), {});
  assert.equal(matchRoute("/haqqimizda", "/elaqe"), null);
  assert.deepEqual(matchRoute("/products/[handle]", "/products/mirmiri-19l"), {
    handle: "mirmiri-19l",
  });
  assert.equal(matchRoute("/products/[handle]", "/products/a/b"), null);
});

test("resolveResponsive cascades desktop -> tablet -> mobile overrides", () => {
  const style = {
    desktop: { fontSize: 48, color: "#111111", fontWeight: 700 },
    tablet: { fontSize: 36 },
    mobile: { fontSize: 26, color: "#222222" },
  };
  assert.deepEqual(resolveResponsive(style, "desktop"), {
    fontSize: 48,
    color: "#111111",
    fontWeight: 700,
  });
  assert.deepEqual(resolveResponsive(style, "tablet"), {
    fontSize: 36,
    color: "#111111",
    fontWeight: 700,
  });
  assert.deepEqual(resolveResponsive(style, "mobile"), {
    fontSize: 26,
    color: "#222222",
    fontWeight: 700,
  });
});

test("buildSiteDocumentFromLegacyTheme + migrateSiteDocument produces valid v1 doc", () => {
  const doc = buildSiteDocumentFromLegacyTheme({
    tenantThemeId: "tt-1",
    templateId: "tpl-1",
    storeName: "Mirmiri Su",
    themeName: "Main Theme",
  });
  const migrated = migrateSiteDocument(doc);
  assert.equal(migrated.schemaVersion, 1);
  assert.equal(migrated.pages[0]?.route, "/");
  assert.ok(migrated.pages.some((p) => p.route === "/404"));
});

test("Immer command patches + inversePatches round-trip to exact original doc", () => {
  const original = buildSiteDocumentFromLegacyTheme({
    tenantThemeId: "tt-2",
    templateId: "tpl-2",
    storeName: "Test Store",
    themeName: "Main",
  });
  const [next, patches, inverse] = produceWithPatches(original, (draft) => {
    draft.theme.colors.primary = "#FF0000";
    draft.pages[0]!.sections[0]!.children[0]!.layout.desktop.x += 50;
  });
  assert.ok(patches.length > 0);
  assert.equal(next.theme.colors.primary, "#FF0000");
  const undone = applyPatches(next, inverse);
  assert.deepEqual(undone, original);
});

test("computeSnap snaps within 5px threshold and emits magenta guide lines", () => {
  const moving = { id: "a", x: 103, y: 52, width: 100, height: 40 };
  const siblings = [{ id: "b", x: 100, y: 120, width: 100, height: 40 }];
  const res = computeSnap(moving, siblings, 1280, 600, 5);
  assert.equal(res.x, 100);
  assert.ok(res.guides.some((g) => g.orientation === "vertical" && g.pos === 100));
});

test("rectsIntersect accurately detects marquee selection overlap", () => {
  const marquee = { id: "m", x: 10, y: 10, width: 100, height: 100 };
  assert.equal(rectsIntersect(marquee, { id: "1", x: 50, y: 50, width: 40, height: 40 }), true);
  assert.equal(rectsIntersect(marquee, { id: "2", x: 200, y: 200, width: 40, height: 40 }), false);
});

console.log(`\nAll ${passed} Visual Site Editor unit tests passed!`);
