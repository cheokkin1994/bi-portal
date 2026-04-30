# Business Group 管理頁 — 流程與請求圖（Mermaid）

在 Cursor 中打開本檔並使用 **Markdown 預覽**。若 Mermaid 未渲染，請安裝擴充 **Markdown Preview Mermaid Support**（`bierner.markdown-mermaid`）。

本頁對應前端 **`/business-groups`**（`AdminAccessPage.tsx`）與 **`GroupRegistryTab.tsx`**；REST 根路徑為 **`/api/access`**（見 `AccessAdminController`）。

下方 **「第 1 節」** 內依序有小節標題 **`1a`、`1b`、`1c`…**（對應標題 `### 1a.`、`### 1b.` 等），這裡的 **1a** 不是數學符號，只是 **第一節底下的子編號**，方便和時序圖一一對照。

**對照「Business flows on this page」區塊**（UI 可摺疊清單）：

| UI 流程分類 | 對應本文（第 1 節內小節） |
|-------------|--------------------------|
| Query / filter business groups | **1a～1c** 全文；左側「Search groups」為**純前端**；**點選某列**會觸發 **1b** |
| Query domains & sub-modules（registry preview） | **1c**；右側 Domain / Business / Owner 三欄為**純前端** |
| Edit group profile | **1d** |
| Manage members & roles | **1e** |
| Maintain domains & sub-modules（Stable codes） | **1f** |

**可選 HTTP 標頭（後端記錄 proposer／稽核用）**：`X-Actor-UserId`、`X-Actor`、`X-Request-Id`。未串登入時可見 [`application.yml`](../backend/src/main/resources/application.yml) 中 `biportal.security.default-actor-user-id` 備援說明。

---

## 1. 依業務流程分類的時序圖

### 1a. 進入 BG 管理頁（初始載入）

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA
  participant S as 後端 API

  U->>C: 進入 Business Group 管理頁
  Note over C: AdminAccessPage 掛載

  par 並行請求
    C->>S: GET /api/access/groups
    S-->>C: GroupSummary[]
  and
    C->>S: GET /api/access/users
    S-->>C: UserSummary[]
  end

  Note over C: groups 載入後觸發 registry 預覽載入見小節 1c
```

---

### 1b. 選定一個業務群組（點選左表列或下拉）

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA
  participant S as 後端 API

  U->>C: 點選某 BG，或由下拉選 groupId

  Note over C: 「Search groups」僅過濾已載入的 groups，無新請求

  C->>S: GET /api/access/groups/{groupId}/members
  S-->>C: MemberRow[]

  Note over C: Group Profile 表單從記憶體選中項帶出名稱/說明
  Note over C: Registry 預覽改為「僅該組」並重新請求資料 見小節 1c
```

---

### 1c. Registry 預覽 — 載入 domains / sub-modules（含「全部 BG」或「單一 BG」）

前端邏輯（`AdminAccessPage`：`groupId === null` 時對**每個** group 順序請求 domains；對該組下每一個 domain 以 `Promise.all` 並行拉 sub-modules）。**右側 Domain code／Business／Owner 三個欄位的篩選**皆在瀏覽器內比對字串，不呼叫 API。

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant C as 前端 SPA
  participant S as 後端 API

  alt Preview 為全部業務群組（未選左表或 Clear）
    loop 對每個 business group（順序）
      C->>S: GET /api/access/groups/{g.id}/domains
      S-->>C: BusinessDomainRow[]
      par 對該組每個 domain
        C->>S: GET /api/access/groups/{g.id}/domains/{d.id}/sub-modules
        S-->>C: BusinessSubModuleRow[]
      end
    end
  else 已選單一 groupId
    C->>S: GET /api/access/groups/{groupId}/domains
    S-->>C: BusinessDomainRow[]
    par 對每個 domain
      C->>S: GET /api/access/groups/{groupId}/domains/{d.id}/sub-modules
      S-->>C: BusinessSubModuleRow[]
    end
  end

  Note over C: registryFilterDomain／Business／Owner 僅過濾已載入列
```

---

### 1d. 編輯並儲存 Group Profile

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA
  participant S as 後端 API

  U->>C: Group Profile 分頁修改名稱/說明後按 Save
  C->>S: PUT /api/access/groups/{groupId}/profile
  Note right of C: JSON body name、description AccessAdminController UpdateGroupRequest
  S-->>C: GroupSummary

  C->>S: GET /api/access/groups
  Note right of C: 重新整理左側列表與下拉顯示
  S-->>C: GroupSummary[]
```

---

### 1e. Members & Roles — Save（移除 → 調整既有角色 → 新增成員）

與伺服器對齊的順序：**先**對 `pendingRemoves` 發 `DELETE`，**再**對既有列 `PUT`（僅角色有變），**再**對 `pendingAdds` 各發一次 `PUT`。

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA
  participant S as 後端 API

  U->>C: 按 Save
  loop 草稿待移除的 userId
    C->>S: DELETE /api/access/groups/{groupId}/members/{userId}
    S-->>C: 204
  end
  loop 既有成員 role 已變更
    C->>S: PUT /api/access/groups/{groupId}/members
    Note right of C: body application json userId role
    S-->>C: MemberRow
  end
  loop 草稿新增成員
    C->>S: PUT /api/access/groups/{groupId}/members
    S-->>C: MemberRow
  end

  C->>S: GET /api/access/groups/{groupId}/members
  S-->>C: MemberRow[]
  Note right of C: loadMembers，清空草稿選取狀態
```

---

### 1f. Domains & sub-modules 分頁 — 載入registry與編輯（`GroupRegistryTab`）

進入此分頁且已選 `groupId` 時：**先**載入 domains；選中列或自動選第一筆 domain 後**再**載入該 domain 下的 sub-modules。Domain／Sub-module 兩區的輸入框篩選同樣為**前端**。

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA GroupRegistryTab
  participant S as 後端 API

  Note over C: groupId 變動時重置 domain 選取並 loadDomains

  C->>S: GET /api/access/groups/{groupId}/domains
  S-->>C: BusinessDomainRow[]

  U->>C: 點選某 domain（或自動選第一筆）
  C->>S: GET /api/access/groups/{groupId}/domains/{domainId}/sub-modules
  S-->>C: BusinessSubModuleRow[]
```

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA GroupRegistryTab
  participant S as 後端 API

  alt 建立或更新 Domain
    U->>C: Modal 確認
    alt 編輯既有
      C->>S: PUT /api/access/groups/{groupId}/domains/{domainId}
    else 新建
      C->>S: POST /api/access/groups/{groupId}/domains
    end
    S-->>C: BusinessDomainRow
    C->>S: GET /api/access/groups/{groupId}/domains
    S-->>C: BusinessDomainRow[]
  end

  alt 刪除 Domain
    U->>C: 確認刪除
    C->>S: DELETE /api/access/groups/{groupId}/domains/{domainId}
    S-->>C: 204
    C->>S: GET /api/access/groups/{groupId}/domains
    S-->>C: BusinessDomainRow[]
  end
```

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA GroupRegistryTab
  participant S as 後端 API

  Note over U,S: Sub-module CRUD URL 不依賴 path 上的 domainId（見 Controller）

  alt 建立或更新 Sub-module
    U->>C: Modal 確認
    alt 編輯既有
      C->>S: PUT /api/access/groups/{groupId}/sub-modules/{subModuleId}
    else 在當選 domain 下新建
      C->>S: POST /api/access/groups/{groupId}/domains/{domainId}/sub-modules
    end
    S-->>C: BusinessSubModuleRow
    C->>S: GET /api/access/groups/{groupId}/domains/{domainId}/sub-modules
    S-->>C: BusinessSubModuleRow[]
  end

  alt 刪除 Sub-module
    U->>C: 確認刪除
    C->>S: DELETE /api/access/groups/{groupId}/sub-modules/{subModuleId}
    S-->>C: 204
    C->>S: GET /api/access/groups/{groupId}/domains/{domainId}/sub-modules
    S-->>C: BusinessSubModuleRow[]
  end

  Note right of C: 建立 domain/sub 時後端可寫 proposer 見 GroupDomainService 與 X-Actor-UserId
```

---

## 2. REST 介面（BG 管理相關）— 簡化類圖

僅列出本頁與子元件會呼叫的端點；平台層建立/刪除 BG、審計列表等由 **Platform administration** 其他畫面使用，此處不展開。

```mermaid
classDiagram
  direction TB

  class AccessAdminController {
    <<RestController>>
    /api/access
    +GET /groups
    +PUT /groups/{groupId}/profile
    +GET /users
    +GET /groups/{groupId}/members
    +PUT /groups/{groupId}/members
    +DELETE /groups/{groupId}/members/{userId}
    +GET /groups/{groupId}/domains
    +POST /groups/{groupId}/domains
    +PUT /groups/{groupId}/domains/{domainId}
    +DELETE /groups/{groupId}/domains/{domainId}
    +GET /groups/{groupId}/domains/{domainId}/sub-modules
    +POST /groups/{groupId}/domains/{domainId}/sub-modules
    +PUT /groups/{groupId}/sub-modules/{subModuleId}
    +DELETE /groups/{groupId}/sub-modules/{subModuleId}
  }

  class AccessAdminService {
    +listGroups()
    +updateGroup()
    +listUsers()
    +listMembers()
    +upsertMember()
    +removeMember()
  }

  class GroupDomainService {
    +listDomains()
    +createDomain()
    +updateDomain()
    +deleteDomain()
    +listSubModules()
    +createSubModule()
    +updateSubModule()
    +deleteSubModule()
  }

  AccessAdminController ..> AccessAdminService : groups users members profile
  AccessAdminController ..> GroupDomainService : domains sub-modules
```

---

## 3. 相關原始碼位置

| 區塊 | 路徑 |
|------|------|
| BG 管理頁 | `frontend/src/AdminAccessPage.tsx` |
| Domain/Sub 編輯分頁 | `frontend/src/GroupRegistryTab.tsx` |
| REST | `backend/src/main/java/com/galaxy/biportal/access/controller/AccessAdminController.java` |
| 成員與群組邏輯 | `backend/.../access/service/AccessAdminService.java` |
| Registry 邏輯 | `backend/.../access/service/GroupDomainService.java` |
