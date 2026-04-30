# Business Glossary 頁 — 後端 REST 接口說明

對應前端路由 **`/glossary`**（`App.tsx`）。REST 前綴 **`/api/glossary/terms`**。控制器：`GlossaryTermController`。

**Base URL**：與前端同源時為 `http://<host>:<port>`。  
目前應用**未強制認證**；本頁相關接口皆為 **GET**（唯讀列表與選項）。

**curl 自測腳本**：[`glossary-api-curl.sh`](glossary-api-curl.sh)  
**前後端時序圖**：[`glossary-diagrams.md`](glossary-diagrams.md)

---

## 1. 接口總覽

| Method | Path | 用途摘要 |
|--------|------|-----------|
| GET | `/api/glossary/terms` | 分頁詞條列表（含搜尋、多值篩選、排序） |
| GET | `/api/glossary/terms/options` | 一次回傳三類選項之精簡集合（若實作有啟用） |
| GET | `/api/glossary/terms/options/business-domains` | 業務域（Domain）字串選項，可關鍵字搜尋 |
| GET | `/api/glossary/terms/options/sub-modules` | Sub-module 字串選項，可關鍵字搜尋 |
| GET | `/api/glossary/terms/options/owners` | Owner 字串選項，可關鍵字搜尋 |

> 說明：前端開頁時主要使用 **三個 `/options/...`** 與 **`/terms` 列表**；`/options` 聚合端點是否存在以 `GlossaryTermController` 為準（本專案已提供 `GET /options`）。

---

## 2. GET `/api/glossary/terms`

回傳**分頁**詞條列表。

### 2.1 Query 參數（`GlossaryTermQuery`）

Spring 以 `@ModelAttribute` 綁定；**陣列型參數**請用**同名重複**傳遞，例如  
`businessDomain=FIN&businessDomain=RISK`。

| 參數 | 類型 | 必填 | 預設 / 限制 | 說明 |
|------|------|------|-------------|------|
| `q` | string | 否 | — | 關鍵字（名稱、描述、公式等；實際欄位以 `GlossaryTermService` / Specification 為準） |
| `businessDomain` | string[] | 否 | — | 可多個；比對業務域（儲存與查詢語意見後端） |
| `subModule` | string[] | 否 | — | 可多個 |
| `status` | string[] | 否 | — | 可多個（如 `active` / `draft` / `deprecated`） |
| `owner` | string[] | 否 | — | 可多個 |
| `sortBy` | string | 否 | `updatedAt` | **允許值**（正則）：`id`、`name`、`englishName`、`businessDomain`、`subModule`、`businessGroupCode`、`owner`、`status`、`createdAt`、`updatedAt` |
| `sortOrder` | string | 否 | `desc` | `asc` 或 `desc`（不分大小寫） |
| `page` | integer | 否 | `1` | ≥ 1 |
| `pageSize` | integer | 否 | `10` | 1～100 |

**驗證失敗**：通常 **400**（如 `sortBy` / `sortOrder` 不合法）。

### 2.2 回應 200：`PageResponse<GlossaryTermListItem>`

### `PageResponse<T>`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `data` | `T[]` | 本頁資料列 |
| `page` | number | 目前頁碼 |
| `pageSize` | number | 每頁筆數 |
| `total` | number | 符合條件總筆數 |
| `totalPages` | number | 總頁數 |

### `GlossaryTermListItem`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `id` | number \| null | |
| `name` | string | 詞條名稱 |
| `englishName` | string | 英文名稱 |
| `businessGroupId` | number | 業務群組 id |
| `businessGroupCode` | string | |
| `businessGroupName` | string | |
| `domainId` | number | |
| `domainCode` | string | |
| `domainName` | string | |
| `subModuleId` | number \| null | |
| `subModuleCode` | string \| null | |
| `subModuleName` | string \| null | |
| `owner` | string | |
| `description` | string \| null | |
| `formula` | string \| null | |
| `sqlInfo` | string \| null | |
| `status` | string | |
| `approvalStatus` | string | |
| `createdAt` | string (ISO-8601) \| null | |
| `updatedAt` | string (ISO-8601) \| null | |

---

## 3. GET `/api/glossary/terms/options`

**回應 200**：`GlossaryTermOptions`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `businessDomains` | string[] | |
| `subModules` | string[] | |
| `owners` | string[] | |

用途：若需**一次**拉三類初始選項可呼叫；前端目前亦會**分別**呼叫下方三個 `options/...` 端點。

---

## 4. GET `/api/glossary/terms/options/business-domains`

| Query | 類型 | 必填 | 說明 |
|-------|------|------|------|
| `q` | string | 否 | 關鍵字過濾（後端 `searchBusinessDomains`） |

**回應 200**：`string[]`

---

## 5. GET `/api/glossary/terms/options/sub-modules`

| Query | 類型 | 必填 | 說明 |
|-------|------|------|------|
| `q` | string | 否 | 關鍵字過濾 |

**回應 200**：`string[]`

---

## 6. GET `/api/glossary/terms/options/owners`

| Query | 類型 | 必填 | 說明 |
|-------|------|------|------|
| `q` | string | 否 | 關鍵字過濾 |

**回應 200**：`string[]`

---

## 7. 實作對照

| 說明 | 路徑 |
|------|------|
| REST 定義 | `backend/.../glossary/controller/GlossaryTermController.java` |
| Query / 驗證 | `backend/.../glossary/dto/GlossaryTermQuery.java` |
| 列表項 / 分頁 / 選項 DTO | `backend/.../glossary/dto/GlossaryTermListItem.java` 等 |
| 業務邏輯 | `backend/.../glossary/service/GlossaryTermService.java` |
