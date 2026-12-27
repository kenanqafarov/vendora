# Vendora & Mirmiri Su — MCP Server Qoşulma Təlimatı

Bu sənəd layihədə istifadə olunan 6 MCP serverinin konfiqurasiyasını və aktivləşdirmə qaydalarını izah edir. Layihə səviyyəli konfiqurasiya faylı [`.mcp.json`](./.mcp.json) kök qovluqda yaradılıb.

## 1. Serverlərin Siyahısı və Məqsədi

| Server | Paket | Məqsəd | Tələb Olunan Parametr / ENV |
| :--- | :--- | :--- | :--- |
| `postgres` | `@modelcontextprotocol/server-postgres` | PostgreSQL sxemini, `tenant_id` cədvəllərini, anbar/tara balansını və miqrasiyaları oxumaq | PostgreSQL connection URL (Docker qalxanda yeniləyin) |
| `agentation` | `agentation-mcp` | Brauzerdə UI elementlərinə klikləyib qeyd yazanda CSS selector, komponent ağacı və fayl yolunu agentə ötürmək | Frontend yaradıldıqdan sonra `agentation` paketi qoşulacaq |
| `playwright` | `@playwright/mcp` | Multi-tenant storefront (`mirmirisu.localhost`), səbət və ERP panellərini canlı brauzerdə test etmək | Əlavə ENV tələb etmir |
| `context7` | `@upstash/context7-mcp` | Next.js, PostgreSQL, Tailwind CSS və `shadcn/ui` rəsmi sənədlərini çəkmək | İstəyə bağlı `CONTEXT7_API_KEY` |
| `github` | `@modelcontextprotocol/server-github` | Branch, commit, PR və issue axınını idarə etmək | `GITHUB_PERSONAL_ACCESS_TOKEN` |
| `sequential-thinking` | `@modelcontextprotocol/server-sequential-thinking` | Tara/bidon dövriyyəsi, kuryer marşrutu və SaaS məhsul strategiyası üzərində dərin analiz | Əlavə ENV tələb etmir |

## 2. Qoşulma Addımları

### A) Antigravity IDE-də aktivləşdirmə
Antigravity qlobal MCP konfiqurasiyasını `~/.gemini/config/mcp_config.json` faylından oxuyur (UI-da: **Additional Options (...) > MCP Servers**):
1. `.mcp.json` içindəki `mcpServers` blokunu `~/.gemini/config/mcp_config.json` faylındakı `mcpServers` obyektinə əlavə edin (və ya IDE-nin MCP ayarlarından import edin).
2. `github` serverində `<YOUR_GITHUB_PERSONAL_ACCESS_TOKEN>` hissəsini öz GitHub PAT açarınızla əvəz edin (`repo`, `read:org` icazələri ilə).
3. Docker PostgreSQL konteyneri işə düşdükdən sonra `postgres` serverindəki connection string-i `.env` faylınızdakı real istifadəçi/şifrə/port ilə uyğunlaşdırın.
4. **Windows Qeydi:** Əgər hər hansı MCP client `npx` əmrini birbaşa tapmasa, `"command": "npx"` əvəzinə `"command": "cmd"` və `"args": ["/c", "npx", "-y", ...]` istifadə edin.

### B) Agentation Frontend İnteqrasiyası (Kod mərhələsində)
Next.js tətbiqi yaradıldıqdan sonra dev mühitində visual feedback üçün:
```bash
npm install -D agentation
```
Sonra root layout-da yalnız development rejimində `<Agentation />` komponenti render olunacaq.

### C) Multi-Tenant Lokal Domen (`mirmirisu.localhost`)
Müasir brauzerlərdə (Chrome/Edge/Playwright) `*.localhost` ünvanları avtomatik olaraq `127.0.0.1`-ə yönlənir. Əlavə olaraq ehtiyac olarsa `C:\Windows\System32\drivers\etc\hosts` faylına `127.0.0.1 mirmirisu.localhost` əlavə edilə bilər.
