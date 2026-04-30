# Business Group 管理頁 — 後端 REST 接口說明

對應前端路由 **`/business-groups`**（`AdminAccessPage.tsx`、`GroupRegistryTab.tsx`）。REST 前綴 **`/api/access`**。控制器：`AccessAdminController`。

**Base URL**：與前端同源時為 `http://<host>:<port>`。  
目前應用**未強制認證**；寫入操作仍可能被後端紀錄到審計表。

**與身分／紀錄有關的可選請求頭**（非必填；後端會讀取用於 `audit_events`、Domain/Sub-module 之 `proposer` 等）：

- `X-Actor-UserId`：對應 `app_users.id`（長整數字串）
- `X-Actor`：文字標籤（例如顯示名）
- `X-Request-Id`：請求追蹤；未送時伺服器可自行產生

若未送 `X-Actor-UserId`，registry **proposer** 可改由後端設定 `biportal.security.default-actor-user-id` 作為備援（見 `application.yml`）。

流程時序見 [`business-group-admin-diagrams.md`](business-group-admin-diagrams.md)。

---

## 1. BG 管理頁會用到的接口（總覽）

| Method | Path | 用途摘要 |
|--------|------|-----------|
| GET | `/api/access/groups` | 載入業務群組列表（左側、下拉、`GroupRegistryTab` 之 `groupId` 來源） |
| PUT | `/api/access/groups/{groupId}/profile` | Group Profile：**名稱、說明**（不含指定 Owner） |
| GET | `/api/access/users` | 成員／候選人用戶清單 |
| GET | `/api/access/groups/{groupId}/members` | 群組成員與角色 |
| PUT | `/api/access/groups/{groupId}/members` | 新增或更新成員角色（Upsert） |
| DELETE | `/api/access/groups/{groupId}/members/{userId}` | 移除成員 |
| GET | `/api/access/groups/{groupId}/domains` | Domain 列表（預覽或 Registry 分頁） |
| POST | `/api/access/groups/{groupId}/domains` | 建立 Domain |
| PUT | `/api/access/groups/{groupId}/domains/{domainId}` | 更新 Domain（**不含改 code**，見 body） |
| DELETE | `/api/access/groups/{groupId}/domains/{domainId}` | 刪除 Domain |
| GET | `/api/access/groups/{groupId}/domains/{domainId}/sub-modules` | 某 Domain 下 Sub-module 列表 |
| POST | `/api/access/groups/{groupId}/domains/{domainId}/sub-modules` | 在該 Domain 下建立 Sub-module |
| PUT | `/api/access/groups/{groupId}/sub-modules/{subModuleId}` | 更新 Sub-module（body 無 domainId path 仍帶 groupId） |
| DELETE | `/api/access/groups/{groupId}/sub-modules/{subModuleId}` | 刪除 Sub-module |

`{groupId}`、`{domainId}`、`{subModuleId}`、`{userId}` 皆為數字路徑變數。

---

## 2. GET `/api/access/groups`

**回應 200**：`GroupSummary[]`

### `GroupSummary`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `id` | number | 群組 id |
| `code` | string | 穩定代碼 |
| `name` | string | 顯示名稱 |
| `description` | string \| null | 描述 |
| `ownerUserId` | number \| null | 指定負責人（多在**平台管理**維護） |
| `ownerDisplayName` | string \| null | 負責人顯示名 |
| `createdAt` | string (ISO-8601) \| null | |
| `updatedAt` | string (ISO-8601) \| null | |

---

## 3. PUT `/api/access/groups/{groupId}/profile`

業務群組管理 UI 之 **Group Profile**。

**Content-Type**：`application/json`

**Request body**：`UpdateGroupRequest`

| 欄位 | 類型 | 必填 | 說明 |
|------|------|------|------|
| `name` | string | 是 | 顯示名稱 |
| `description` | string \| null | 否 | 可傳空字串或省略語意視前端 |

**回應 200**：更新後 `GroupSummary`  
常見錯誤：**404**（群組不存在）、**400**（驗證失敗）

---

## 4. GET `/api/access/users`

**回應 200**：`UserSummary[]`（Members 分頁候選人用戶等）

### `UserSummary`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `id` | number | 用戶 id |
| `username` | string | 登入／API 用內部帳號 |
| `internalUserId` | string | **JSON 別名**：與 `username` 相同（方便前端統一命名） |
| `displayName` | string | 顯示名稱 |
| `globalAdmin` | boolean | 是否平台級管理員 |
| `email` | string \| null | |
| `identityProvider` | string \| null | 如 `LOCAL` |
| `externalSubject` | string \| null | IdP subject |
| `externalTenantId` | string \| null | 租戶 |

---

## 5. GET `/api/access/groups/{groupId}/members`

**回應 200**：`MemberRow[]`

### `MemberRow`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `membershipId` | number | 群組成員關係主鍵 |
| `userId` | number | 用戶 id |
| `username` | string | |
| `internalUserId` | string | 等同 `username`（JSON） |
| `displayName` | string | |
| `role` | string | 如 `BUSINESS_GROUP_OWNER`、`BUSINESS_GROUP_ANALYST`；`VIEWER` 為相容舊資料 |
| `platformAdmin` | boolean | **平台管理員不因群組角色被視為較低權限**（僅標示／稽核語意） |

---

## 6. PUT `/api/access/groups/{groupId}/members`

對單一成員 **新增或更新角色**（Upsert）。

**Request body**：`PutMemberRequest`

| 欄位 | 類型 | 必填 | 說明 |
|------|------|------|------|
| `userId` | number | 是 | 目標 `app_users.id` |
| `role` | string | 是 | UI 對新成員多為 `BUSINESS_GROUP_ANALYST`；**不可**為 `VIEWER` 語意新增（詳見後端錯誤說明） |

**回應 200**：`MemberRow`  
常見：**400**（角色不合法、`VIEWER` 限制）、**404**（用戶或群組不存在）

---

## 7. DELETE `/api/access/groups/{groupId}/members/{userId}`

將該用戶自群組成員移除。

**回應 204**：無 body

---

## 8. Registry：Domain CRUD

### 8.1 GET `/api/access/groups/{groupId}/domains`

**回應 200**：`BusinessDomainRow[]`

### `BusinessDomainRow`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `id` | number | |
| `code` | string | 穩定代碼 |
| `name` | string | |
| `description` | string \| null | |
| `proposerUserId` | number \| null | 提出者 |
| `proposerDisplayName` | string \| null | |
| `proposedAt` | string (ISO-8601) \| null | |
| `updatedAt` | string (ISO-8601) \| null | |

### 8.2 POST `/api/access/groups/{groupId}/domains`

**Body**：`CreateBusinessDomainRequest`

| 欄位 | 類型 | 必填 |
|------|------|------|
| `code` | string | 是 |
| `name` | string | 是 |
| `description` | string \| null | 否 |

**回應 201**：`BusinessDomainRow`

### 8.3 PUT `/api/access/groups/{groupId}/domains/{domainId}`

**Body**：`UpdateBusinessDomainRequest` — **只能改 name / description，不含 code**

| 欄位 | 類型 | 必填 |
|------|------|------|
| `name` | string | 是 |
| `description` | string \| null | 否 |

**回應 200**：`BusinessDomainRow`

### 8.4 DELETE `/api/access/groups/{groupId}/domains/{domainId}`

**回應 204**

---

## 9. Registry：Sub-module CRUD

### 9.1 GET `/api/access/groups/{groupId}/domains/{domainId}/sub-modules`

**回應 200**：`BusinessSubModuleRow[]`

### `BusinessSubModuleRow`

| 欄位 | 類型 | 說明 |
|------|------|------|
| `id` | number | |
| `domainId` | number | 所屬 domain |
| `code` | string | |
| `name` | string | |
| `description` | string \| null | |
| `proposerUserId` | number \| null | |
| `proposerDisplayName` | string \| null | |
| `proposedAt` | string (ISO-8601) \| null | |
| `updatedAt` | string (ISO-8601) \| null | |

### 9.2 POST `/api/access/groups/{groupId}/domains/{domainId}/sub-modules`

**Body**：`CreateBusinessSubModuleRequest`

| 欄位 | 類型 | 必填 |
|------|------|------|
| `code` | string | 是 |
| `name` | string | 是 |
| `description` | string \| null | 否 |

**回應 201**：`BusinessSubModuleRow`

### 9.3 PUT `/api/access/groups/{groupId}/sub-modules/{subModuleId}`

**Body**：`UpdateBusinessSubModuleRequest` — **只能改 name / description，不含 code**

| 欄位 | 類型 | 必填 |
|------|------|------|
| `name` | string | 是 |
| `description` | string \| null | 否 |

**回應 200**：`BusinessSubModuleRow`

### 9.4 DELETE `/api/access/groups/{groupId}/sub-modules/{subModuleId}`

**回應 204**

---

## 10. 同前綴、但主要在「Platform administration」的接口

BG 頁若在文字上提到「指派 Owner」「建立群組」等，往往在 **Platform** 畫面操作；對應 API 仍在 `/api/access`：

| Method | Path | 說明 |
|--------|------|------|
| POST | `/api/access/groups` | 建立群組（`CreateGroupRequest`：含 `ownerUserId`） |
| PUT | `/api/access/groups/{groupId}/platform` | 平台更新群組＋指定 Owner |
| DELETE | `/api/access/groups/{groupId}` | 刪除群組 |
| POST | `/api/access/users` | 建立用戶 |
| PUT | `/api/access/users/{userId}` | 更新用戶 |
| GET | `/api/access/audit-events` | 審計列表；Query：`limit`（預設 200）、`q`（可選） |

DTO 欄位定義見 `AccessDtos.java`。

---

## 11. 實作對照

| 說明 | 路徑 |
|------|------|
| REST 定義 | `backend/.../access/controller/AccessAdminController.java` |
| DTO / Request body | `backend/.../access/dto/AccessDtos.java` |
| 群組與成員邏輯 | `backend/.../access/service/AccessAdminService.java` |
| Domain / Sub-module | `backend/.../access/service/GroupDomainService.java` |
