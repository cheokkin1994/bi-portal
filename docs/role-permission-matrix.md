# 角色權限矩陣（產品定義）

來源：業務對齊用 RBAC 表。實作時以本檔為驗收參考；細節可再收斂命名（英文 role 名建議固定，方便程式與 API）。

**圖例：** V=View，E=Edit，A=Approve，P=Propose；Y=允許，N=不允許。

## 資源維度

| 資源 | 可用動作 |
|------|----------|
| Business Group | V, E |
| Business Domain | V, E, A, P |
| Business Module | V, E, A, P |
| Business Terms | V, E, A, P |

## 角色 × 權限（與你提供的矩陣一致）

| Role | Business Group | Business Domain | Business Module | Business Terms |
|------|------------------|-----------------|-----------------|----------------|
| **Admin** | V✓ E✓ | V✓ E✓ A✓ P✓ | V✓ E✓ A✓ P✓ | V✓ E✓ A✓ P✓ |
| **Business Group Owner** | V✓ E✗ | V✓ E✓ A✓ P✓ | V✓ E✓ A✓ P✓ | V✓ E✓ A✓ P✓ |
| **Business Group Analyst** | V✓ E✗ | V✓ E✗ A✗ P✓ | V✓ E✗ A✗ P✓ | V✓ E✗ A✗ P✓ |
| **Viewer（預設）** | V✓ E✗ | V✓ E✗ A✗ P✗ | V✓ E✗ A✗ P✗ | V✓ E✗ A✗ P✗ |

## Viewer：未登入預設 vs 庫內成員

矩陣裡的 **Viewer** 在產品上可拆成兩層（建議這樣實作，不必矛盾）：

| 概念 | 要不要登入 | 要不要 `group_memberships` 一列 |
|------|------------|-----------------------------------|
| **匿名／對外唯讀** | 否 | **否**。API 層對「公開可讀」的資源（例如詞條列表／詳情 GET）設 **`permitAll`** 或同等效果，視為**內建 Viewer**，不建立 `app_users`。 |
| **登入後的 Viewer** | 是 | **不在 `group_memberships` 建列**：預設皆可 View；群組表只記 **Owner / Analyst** 等需抬權的身分。 |

因此：**「預設不用登入就能 View」** 靠 **路由／安全設定** 表達即可，**不必**為每個訪客插入 `VIEWER` 資料列。庫裡的 `VIEWER` 只用於**已建帳、且被指派為群組唯讀成員**的人；未登入者從不進 `group_memberships`。

## 平台管理員（`global_admin`）與群組角色

- **不矛盾**：`app_users.global_admin = true` 表示**全平台**權限（對應矩陣中的 **Admin**）。`group_memberships.role` 只表示**在該 Business Group 下的成員身分**（範圍、稽核、UI 預設範圍等）。
- **有效權限**應視為 **max(平台層級, 群組角色)**：平台管理員不會因為在某一個群組被標成 `VIEWER` 而失去全站管理權限。
- **前端**：「加入群組」清單**不列出**平台管理員（不由此流程管理）；若日後需在庫內保留其 `group_memberships` 列，應另闢流程或後台操作。

## 實作備註（已落地：群組內角色分配）

- **資料表**：`business_groups`（含 **`created_by_user_id`**、**`owner_user_id`**，皆 FK `app_users`）、`app_users`、`group_memberships`。以上在 **`V2__access_groups_users_memberships.sql`** 內一次建立並種子回填。
- **REST（開發期未接登入，請勿暴露公網）**  
  - `GET /api/access/groups`、`GET /api/access/users`、`POST /api/access/users`（body 可含選填 `email`，供通知／目錄對齊）  
  - `PUT /api/access/groups/{groupId}/profile` body `{"name":"…","description":"…"}`（僅群組顯示名稱／說明；**`owner_user_id`** 由日後**平台管理員專用**的 Business Group 管理入口維護，不在此 API 修改）  
  - `GET /api/access/groups/{groupId}/members`  
  - `PUT /api/access/groups/{groupId}/members` body `{"userId":1,"role":"BUSINESS_GROUP_ANALYST"}`（**不可** `VIEWER`：預設皆可 View，群組內只存 **Owner / Analyst** 等需明確授予的角色；`V3__remove_viewer_group_memberships.sql` 會清掉舊的 `VIEWER` 列）  
  - `DELETE /api/access/groups/{groupId}/members/{userId}`
  - **平台管理（預期僅 platform admin；目前未接登入）**  
    - `PUT /api/access/users/{userId}` body `{"displayName":"…","email":null,"globalAdmin":false}`  
    - `POST /api/access/groups` body `{"code":"…","name":"…","description":null,"ownerUserId":null,"createdByUserId":null}`（`code` 唯一、建立後不可改）  
    - `PUT /api/access/groups/{groupId}/platform` body `{"name":"…","description":null,"ownerUserId":null}`（名稱／說明／指定 owner）  
    - `DELETE /api/access/groups/{groupId}`（刪除群組及其成員關聯）
- **稽核（Audit events）**
  - 目前已落地最小事件表：`audit_events`（`V4__audit_events.sql`）
  - 寫入範圍：建立/更新/刪除 Business Group、建立/更新 User、群組成員 upsert/remove、Group profile 更新
  - 尚未接登入前，操作者欄位可先留空；或在開發期用 request header 模擬：
    - `X-Actor: Alice Admin`
    - `X-Actor-UserId: 1`
- **前端**：**Business group management**——**Group profile**（名稱／說明；owner 唯讀）與 **Members & roles**（成員角色）。**Platform administration**——**Users**（建立／編輯使用者與 platform admin）與 **Business groups**（建立／編輯 owner／刪除群組）。日後接上 RBAC 再收斂可見性。

### 與 IT 身分打通（預留欄位，`app_users`）

| 欄位 | 用途 |
|------|------|
| `email` | IdP 的 UPN／主要郵件；**本地帳可空**，但建議填寫以便 **通知**（郵件／產品內提醒）與日後 IdP 對齊；建立使用者 API 可選帶入 `email`。 |
| `identity_provider` | 來源：`LOCAL`、`ENTRA_ID`、`AD_FS`、`SAML` 等（常數見 `IdentityProviderKind`） |
| `external_subject` | IdP 穩定使用者 id（如 Entra `oid`、SAML Persistent NameID） |
| `external_tenant_id` | 目錄／租戶 id（如 Entra tenant GUID） |
| `idp_issuer` | OIDC `iss` 或 SAML Entity ID，便於日後驗證與多 IdP 並存 |
| `external_updated_at` | 若做目錄／Profile 同步，記最後同步時間 |

部分唯一索引：`(identity_provider, external_subject)` 在兩者皆非空時唯一，避免同一 IdP 帳號對應多列。新建本地使用者時會寫入 `identity_provider = LOCAL`。

- **Analyst** 在 Domain / Module / Terms 上：**可 Propose，不可 Edit / Approve** —— 通常對應「變更請求／草稿提交」流程，而不是直接改已發布資料。
- **Owner** 唯一與 Admin 的差異：**不可 Edit Business Group**（可解讀為不能改「群組」本身設定，但仍可管下級 Domain/Module/Terms）。
- **Viewer（登入成員）**：全資源僅 View；可指派給已建帳使用者。**匿名訪客**不建列，由 API 對 GET 開放唯讀實現「預設 Viewer」。

## 與現有程式概念的對應（待你們定義）

| 矩陣中的名稱 | 目前程式／庫表 | 缺口 |
|--------------|----------------|------|
| Business Terms | `glossary_terms` | 已有；需掛 **scope**（屬於哪個 Group/Domain/Module） |
| Business Module | `sub_module`（字串）或未來獨立實體 | 若只要篩選可先沿用欄位；要「管到模組」建議獨立表 |
| Business Domain | `business_domain`（字串）或未來獨立實體 | 同上 |
| Business Group | `business_groups` | Domain 掛載關係可後續建模 |

權限判定時需要知道：**當前使用者在當前 Business Group 下的角色**（同一人在不同 Group 可否不同角色，由產品決定；常見為「每 Group 一個角色」）。
