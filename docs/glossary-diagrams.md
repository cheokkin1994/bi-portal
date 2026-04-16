# Glossary 圖表（Mermaid）

在 Cursor 中打開本檔並使用 **Markdown 預覽**。若 Mermaid 未渲染，請安裝擴充 **Markdown Preview Mermaid Support**（`bierner.markdown-mermaid`）。

---

## 1. 前後端交互時序圖

僅**瀏覽器 SPA** 與 **Spring Boot REST**。依行為拆成三張圖（同一份邏輯見 `App.tsx`：`useEffect` 初始選項、`load`、下拉 `onSearch` debounce、`Apply Search`）。

### 1a. 打開頁面

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA
  participant S as 後端 API

  U->>C: 開啟網站
  C->>S: GET /
  S-->>C: 200 index.html
  Note over C: 載入 JS，React 掛載

  par 並行請求實際為 Promise.all
    C->>S: GET /api/glossary/terms
    Note right of C: page pageSize sortBy sortOrder，此時尚無套用篩選
    S-->>C: PageResponse
  and
    C->>S: GET /api/glossary/terms/options/business-domains
    S-->>C: string[]
  and
    C->>S: GET /api/glossary/terms/options/sub-modules
    S-->>C: string[]
  and
    C->>S: GET /api/glossary/terms/options/owners
    S-->>C: string[]
  end
```

### 1b. 選擇篩選選項時（草稿階段）

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA
  participant S as 後端 API

  U->>C: 在下拉搜尋框輸入關鍵字
  Note over C: 約 250ms debounce
  C->>S: GET /api/glossary/terms/options/business-domains?q=...
  Note right of C: sub-modules owners 同理，依目前操作的是哪個下拉
  S-->>C: string[]

  U->>C: 多選 domain module owner 或 status
  Note over C: 只更新草稿 state，不呼叫詞條列表 API
```

### 1c. 按 Apply Search

```mermaid
%%{init: { "sequence": { "mirrorActors": false, "messageMargin": 22 } }}%%
sequenceDiagram
  participant U as 使用者
  participant C as 前端 SPA
  participant S as 後端 API

  U->>C: 按 Apply Search
  C->>C: 搜尋框內容寫入已套用 q
  C->>C: 草稿篩選寫入已套用
  C->>C: page 設為 1
  C->>S: GET /api/glossary/terms
  Note right of C: q、多個 businessDomain subModule owner status、排序、分頁
  S-->>C: PageResponse
```

---

## 2. 類圖（一）REST 與傳輸模型

```mermaid
classDiagram
  direction TB

  class GlossaryTermController {
    +list(GlossaryTermQuery) PageResponse
    +options() GlossaryTermOptions
    +businessDomains(String q) List
    +subModules(String q) List
    +owners(String q) List
  }

  class GlossaryTermQuery {
    <<record>>
    String q
    String businessDomain
    String subModule
    String status
    String owner
    String sortBy
    String sortOrder
    Integer page
    Integer pageSize
  }

  class GlossaryTermListItem {
    <<record>>
    Long id
    String name
    String englishName
    String businessDomain
    String subModule
    String owner
    String description
    String formula
    String sqlInfo
    String status
    String approvalStatus
    OffsetDateTime updatedAt
  }

  class PageResponse {
    <<record>>
    List data
    int page
    int pageSize
    long total
    int totalPages
  }

  class GlossaryTermOptions {
    <<record>>
    List businessDomains
    List subModules
    List owners
  }

  GlossaryTermController ..> GlossaryTermQuery : 綁定 GET 參數
  GlossaryTermController ..> PageResponse : JSON
  GlossaryTermController ..> GlossaryTermListItem : data 元素
  GlossaryTermController ..> GlossaryTermOptions : JSON
  PageResponse ..> GlossaryTermListItem : T 實際為列表項
```

---

## 3. 類圖（二）服務、查詢條件與持久層

```mermaid
classDiagram
  direction TB

  class GlossaryTermService {
    -GlossaryTermRepository repo
    +list(GlossaryTermQuery) PageResponse
    +options() GlossaryTermOptions
    +searchBusinessDomains(String) List
    +searchSubModules(String) List
    +searchOwners(String) List
  }

  class GlossaryTermRepository {
    <<interface>>
    +findAll(Specification, Pageable) Page
    +findDistinctBusinessDomains(Pageable) List
    +searchBusinessDomains(String, Pageable) List
    +findDistinctSubModules(Pageable) List
    +searchSubModules(String, Pageable) List
    +findDistinctOwners(Pageable) List
    +searchOwners(String, Pageable) List
  }

  class GlossaryTermSpecification {
    +byQuery(GlossaryTermQuery) Specification
  }

  class GlossaryTerm {
    <<entity>>
    Long id
    String name
    String englishName
    String businessDomain
    String subModule
    String description
    String formula
    String sqlInfo
    String owner
    String status
    String approvalStatus
    OffsetDateTime updatedAt
  }

  class GlossaryTermQuery {
    <<record>>
    String q
    String businessDomain
    String subModule
    String status
    String owner
    String sortBy
    String sortOrder
    Integer page
    Integer pageSize
  }

  GlossaryTermService --> GlossaryTermRepository : 注入
  GlossaryTermService ..> GlossaryTermSpecification : 靜態 byQuery
  GlossaryTermService ..> GlossaryTermQuery : list 入參
  GlossaryTermSpecification ..> GlossaryTermQuery : 組 where
  GlossaryTermSpecification ..> GlossaryTerm : 欄位條件
  GlossaryTermRepository ..> GlossaryTerm : JPA 實體
  GlossaryTermService ..> GlossaryTerm : 轉 DTO
```
