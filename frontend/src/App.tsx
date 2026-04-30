import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Button,
  Card,
  ConfigProvider,
  Input,
  Layout,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  theme,
} from 'antd'
import type { TableProps } from 'antd'
import zhTW from 'antd/locale/zh_TW'
import AdminAccessPage from './AdminAccessPage'
import AdminUsersPage from './AdminUsersPage'
import { formatUtcLabel } from './formatUtc'

/** Dev: always on. Production: set `VITE_SHOW_PLATFORM_ADMIN=true` to show (until real auth gates this). */
function isPlatformAdminNavVisible(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_SHOW_PLATFORM_ADMIN === 'true'
}

const PATH_GLOSSARY = '/glossary'
const PATH_BUSINESS_GROUPS = '/business-groups'
const PATH_PLATFORM = '/platform'

const SPA_PATHS = [PATH_GLOSSARY, PATH_BUSINESS_GROUPS, PATH_PLATFORM] as const

function viewFromPathname(pathname: string): 'glossary' | 'accessGroups' | 'platformUsers' {
  if (pathname === PATH_BUSINESS_GROUPS) return 'accessGroups'
  if (pathname === PATH_PLATFORM) return 'platformUsers'
  return 'glossary'
}

const { Header, Content } = Layout
const { Title, Text } = Typography

type GlossaryTermRow = {
  id: number
  name: string
  englishName: string
  businessGroupId: number
  businessGroupCode: string
  businessGroupName: string
  domainId: number
  domainCode: string
  domainName: string
  subModuleId: number | null
  subModuleCode: string | null
  subModuleName: string | null
  owner: string
  description?: string
  formula?: string
  sqlInfo?: string
  status: string
  approvalStatus: string
  createdAt?: string
  updatedAt: string
}

type PageResponse<T> = {
  data: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

const SORT_FIELDS = [
  'id',
  'name',
  'businessGroupCode',
  'businessDomain',
  'subModule',
  'owner',
  'status',
  'createdAt',
  'updatedAt',
] as const

type SortField = (typeof SORT_FIELDS)[number]

function isSortField(v: string): v is SortField {
  return (SORT_FIELDS as readonly string[]).includes(v)
}

function selectOptions(selected: string[], remote: string[]) {
  return [...selected, ...remote]
    .filter((v, i, arr) => Boolean(v?.trim()) && arr.indexOf(v) === i)
    .map((v) => ({ value: v, label: v }))
}

function statusTag(status: string) {
  const color =
    status === 'active'
      ? 'blue'
      : status === 'draft'
        ? 'default'
        : status === 'deprecated'
          ? 'volcano'
          : 'default'
  return <Tag color={color}>{status}</Tag>
}

function approvalTag(approval: string) {
  const a = approval.toLowerCase()
  const color =
    a === 'approved'
      ? 'success'
      : a === 'pending' || a === 'reviewing' || a === 'in_review'
        ? 'warning'
        : a === 'rejected'
          ? 'error'
          : 'default'
  return (
    <Tag
      color={color}
      style={{ borderRadius: 999, paddingInline: 10, fontWeight: 600, border: 'none' }}
    >
      {approval}
    </Tag>
  )
}

type AuthSession =
  | { kind: 'loading' }
  | { kind: 'oauth_off' }
  | { kind: 'anonymous' }
  | { kind: 'user'; displayName: string; platformAdmin: boolean }

async function fetchAuthSession(): Promise<Exclude<AuthSession, { kind: 'loading' }>> {
  try {
    const response = await fetch('/api/me', { credentials: 'include' })
    if (response.ok) {
      const data = (await response.json()) as Record<string, unknown>
      if (data.oauthLoginEnabled === false) return { kind: 'oauth_off' }
      if (typeof data.userId === 'number') {
        return {
          kind: 'user',
          displayName:
            typeof data.displayName === 'string' && data.displayName.trim()
              ? data.displayName.trim()
              : `User ${data.userId}`,
          platformAdmin: Boolean(data.platformAdmin),
        }
      }
      return { kind: 'anonymous' }
    }
    return { kind: 'anonymous' }
  } catch {
    return { kind: 'anonymous' }
  }
}

async function fetchTerms(params: URLSearchParams): Promise<PageResponse<GlossaryTermRow>> {
  const response = await fetch(`/api/glossary/terms?${params.toString()}`)
  if (!response.ok) {
    throw new Error(`Request failed: HTTP ${response.status}`)
  }
  return response.json() as Promise<PageResponse<GlossaryTermRow>>
}

async function fetchOptionList(path: string, q: string): Promise<string[]> {
  const params = new URLSearchParams()
  if (q.trim()) params.set('q', q.trim())
  const response = await fetch(`/api/glossary/terms/options/${path}?${params.toString()}`)
  if (!response.ok) {
    throw new Error(`Options request failed: HTTP ${response.status}`)
  }
  return response.json() as Promise<string[]>
}

export default function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const appView = useMemo(() => viewFromPathname(location.pathname), [location.pathname])

  const [authSession, setAuthSession] = useState<AuthSession>({ kind: 'loading' })

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const session = await fetchAuthSession()
      if (!cancelled) setAuthSession(session)
    })()
    return () => {
      cancelled = true
    }
  }, [location.pathname])

  const showPlatformNav =
    isPlatformAdminNavVisible() || (authSession.kind === 'user' && authSession.platformAdmin)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<GlossaryTermRow[]>([])
  const [total, setTotal] = useState(0)

  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')

  // remote options for Select
  const [businessDomainOptions, setBusinessDomainOptions] = useState<string[]>([])
  const [subModuleOptions, setSubModuleOptions] = useState<string[]>([])
  const [ownerOptions, setOwnerOptions] = useState<string[]>([])

  const [businessDomainLoading, setBusinessDomainLoading] = useState(false)
  const [subModuleLoading, setSubModuleLoading] = useState(false)
  const [ownerLoading, setOwnerLoading] = useState(false)

  // draft filters (user changes dropdowns, but doesn't apply yet)
  const [businessDomainDraft, setBusinessDomainDraft] = useState<string[]>([])
  const [subModuleDraft, setSubModuleDraft] = useState<string[]>([])
  const [ownerDraft, setOwnerDraft] = useState<string[]>([])
  const [statusDraft, setStatusDraft] = useState<string[]>([])

  // applied filters (actually used for fetching list)
  const [businessDomain, setBusinessDomain] = useState<string[]>([])
  const [subModule, setSubModule] = useState<string[]>([])
  const [owner, setOwner] = useState<string[]>([])
  const [status, setStatus] = useState<string[]>([])

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sortBy, setSortBy] = useState<SortField>('updatedAt')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    if (location.pathname === '/') {
      navigate(PATH_GLOSSARY, { replace: true })
      return
    }
    if (!SPA_PATHS.includes(location.pathname as (typeof SPA_PATHS)[number])) {
      navigate(PATH_GLOSSARY, { replace: true })
    }
  }, [location.pathname, navigate])

  useEffect(() => {
    if (authSession.kind === 'loading') return
    if (!showPlatformNav && location.pathname === PATH_PLATFORM) {
      navigate(PATH_GLOSSARY, { replace: true })
    }
  }, [authSession.kind, showPlatformNav, location.pathname, navigate])

  useEffect(() => {
    // initial load (top 50 alphabetically)
    void (async () => {
      try {
        const [domains, modules, owners] = await Promise.all([
          fetchOptionList('business-domains', ''),
          fetchOptionList('sub-modules', ''),
          fetchOptionList('owners', ''),
        ])
        setBusinessDomainOptions(domains)
        setSubModuleOptions(modules)
        setOwnerOptions(owners)
      } catch (e) {
        console.warn(e)
      }
    })()
  }, [])

  // debounce search helpers (no extra deps)
  const debouncedSearch = useMemo(() => {
    const timers = new Map<string, number>()
    return (key: string, fn: () => void, delayMs = 250) => {
      const existing = timers.get(key)
      if (existing) window.clearTimeout(existing)
      const t = window.setTimeout(fn, delayMs)
      timers.set(key, t)
    }
  }, [])

  const load = useCallback(async () => {
    
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sortBy,
      sortOrder,
    })
    if (q.trim()) {
      params.set('q', q.trim())
    }
    for (const v of businessDomain) {
      const t = v.trim()
      if (t) params.append('businessDomain', t)
    }
    for (const v of subModule) {
      const t = v.trim()
      if (t) params.append('subModule', t)
    }
    for (const v of owner) {
      const t = v.trim()
      if (t) params.append('owner', t)
    }
    for (const v of status) {
      const t = v.trim()
      if (t) params.append('status', t)
    }
    try {
      const data = await fetchTerms(params)
      setRows(data.data ?? [])
      setTotal(data.total ?? 0)
    } catch (e) {
      setRows([])
      setTotal(0)
      setError(e instanceof Error ? e.message : 'Load failed')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, q, sortBy, sortOrder, businessDomain, subModule, owner, status])

  useEffect(() => {
    void load()
  }, [load])

  const columns: TableProps<GlossaryTermRow>['columns'] = [
    {
      title: 'Term name',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      sorter: true,
      sortOrder:
        sortBy === 'name' ? (sortOrder === 'asc' ? 'ascend' : 'descend') : null,
      render: (value: string, record) => (
        <span>
          <span style={{ fontWeight: 700, color: 'rgba(255,255,255,0.96)' }}>{value}</span>
          {record.englishName ? (
            <div style={{ marginTop: 4, fontSize: 12, color: 'rgba(183,192,223,0.85)' }}>
              {record.englishName}
            </div>
          ) : null}
        </span>
      ),
    },
    {
      title: 'Business group',
      dataIndex: 'businessGroupCode',
      key: 'businessGroupCode',
      minWidth: 110,
      ellipsis: true,
      sorter: true,
      sortOrder:
        sortBy === 'businessGroupCode'
          ? sortOrder === 'asc'
            ? 'ascend'
            : 'descend'
          : null,
      render: (code: string, r) => (
        <span title={r.businessGroupName}>
          <Text code>{code}</Text>
        </span>
      ),
    },
    {
      title: 'Domain',
      dataIndex: 'domainCode',
      key: 'businessDomain',
      minWidth: 140,
      ellipsis: true,
      sorter: true,
      sortOrder:
        sortBy === 'businessDomain'
          ? sortOrder === 'asc'
            ? 'ascend'
            : 'descend'
          : null,
      render: (_: string, r) => (
        <span>
          <Text>{r.domainName}</Text>
          <div style={{ marginTop: 2, fontSize: 11, color: 'rgba(183,192,223,0.75)' }}>
            <Text code style={{ fontSize: 11 }}>
              {r.domainCode}
            </Text>
          </div>
        </span>
      ),
    },
    {
      title: 'Sub-module',
      key: 'subModule',
      minWidth: 140,
      ellipsis: true,
      sorter: true,
      sortOrder:
        sortBy === 'subModule' ? (sortOrder === 'asc' ? 'ascend' : 'descend') : null,
      render: (_: unknown, r) =>
        r.subModuleCode ? (
          <span title={r.subModuleName ?? r.subModuleCode}>
            <Text>{r.subModuleName}</Text>
            <div style={{ marginTop: 2, fontSize: 11, color: 'rgba(183,192,223,0.75)' }}>
              <Text code style={{ fontSize: 11 }}>
                {r.subModuleCode}
              </Text>
            </div>
          </span>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Owner',
      dataIndex: 'owner',
      key: 'owner',
      minWidth: 110,
      ellipsis: true,
      sorter: true,
      sortOrder:
        sortBy === 'owner'
          ? sortOrder === 'asc'
            ? 'ascend'
            : 'descend'
          : null,
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      minWidth: 220,
      ellipsis: true,
    },
    {
      title: 'Formula',
      dataIndex: 'formula',
      key: 'formula',
      minWidth: 220,
      ellipsis: true,
    },
    {
      title: 'SQL info',
      dataIndex: 'sqlInfo',
      key: 'sqlInfo',
      minWidth: 240,
      ellipsis: true,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      sorter: true,
      sortOrder:
        sortBy === 'status'
          ? sortOrder === 'asc'
            ? 'ascend'
            : 'descend'
          : null,
      render: (v: string) => statusTag(v),
    },
    {
      title: 'Approval',
      dataIndex: 'approvalStatus',
      key: 'approvalStatus',
      width: 110,
      render: (v: string) => approvalTag(v),
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 200,
      sorter: true,
      sortOrder:
        sortBy === 'createdAt'
          ? sortOrder === 'asc'
            ? 'ascend'
            : 'descend'
          : null,
      render: (v: string | undefined) => formatUtcLabel(v),
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 200,
      sorter: true,
      sortOrder:
        sortBy === 'updatedAt'
          ? sortOrder === 'asc'
            ? 'ascend'
            : 'descend'
          : null,
      render: (v: string) => formatUtcLabel(v),
    },
  ]

  const onTableChange: TableProps<GlossaryTermRow>['onChange'] = (
    pagination,
    _filters,
    sorter,
  ) => {
    if (pagination.current != null) {
      setPage(pagination.current)
    }
    if (pagination.pageSize != null && pagination.pageSize !== pageSize) {
      setPageSize(pagination.pageSize)
      setPage(1)
    }
    if (!Array.isArray(sorter) && sorter.field && sorter.order) {
      const field = String(sorter.field)
      if (isSortField(field)) {
        setSortBy(field)
        setSortOrder(sorter.order === 'ascend' ? 'asc' : 'desc')
      }
    }
  }

  return (
    <ConfigProvider
      locale={zhTW}
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#8b7fff',
          borderRadiusLG: 12,
          colorBgLayout: '#0b1020',
          colorBgContainer: '#2b3151',
          colorText: 'rgba(238, 242, 255, 0.95)',
          colorTextSecondary: 'rgba(183, 192, 223, 0.88)',
          colorTextTertiary: 'rgba(143, 154, 196, 0.9)',
          colorBorderSecondary: 'rgba(255, 255, 255, 0.08)',
        },
        components: {
          Layout: {
            headerBg: 'rgba(26, 31, 56, 0.95)',
            bodyBg: 'transparent',
            footerBg: 'transparent',
          },
          Card: {
            colorBgContainer: 'rgba(43, 49, 81, 0.92)',
            colorBorderSecondary: 'rgba(255, 255, 255, 0.1)',
          },
          Table: {
            headerBg: '#252b46',
            headerColor: 'rgba(200, 210, 255, 0.78)',
            headerSplitColor: 'rgba(255, 255, 255, 0.08)',
            rowHoverBg: 'rgba(255, 255, 255, 0.04)',
            borderColor: 'rgba(255, 255, 255, 0.08)',
            colorBgContainer: 'rgba(21, 26, 53, 0.35)',
          },
          Input: {
            colorBgContainer: 'rgba(13, 18, 40, 0.55)',
            activeBorderColor: 'rgba(138, 180, 255, 0.55)',
            hoverBorderColor: 'rgba(138, 180, 255, 0.35)',
          },
          Select: {
            optionSelectedBg: 'rgba(139, 127, 255, 0.22)',
            optionActiveBg: 'rgba(255, 255, 255, 0.06)',
          },
          Tabs: {
            itemColor: 'rgba(183, 192, 223, 0.75)',
            itemSelectedColor: '#8b7fff',
            itemHoverColor: '#a89fff',
            itemActiveColor: '#8b7fff',
            inkBarColor: '#8b7fff',
            titleFontSizeLG: 16,
          },
          Pagination: {
            colorBgContainer: 'rgba(13, 18, 40, 0.55)',
          },
        },
      }}
    >
      <Layout className="app-shell" style={{ minHeight: '100vh' }}>
        <Header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingInline: 24,
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <Title level={4} style={{ color: '#fff', margin: 0, fontWeight: 600 }}>
            {appView === 'glossary'
              ? 'Business Glossary'
              : appView === 'accessGroups'
                ? 'Business Group'
                : 'Admin'}
          </Title>
          <Space wrap>
            <Button
              type={appView === 'glossary' ? 'primary' : 'default'}
              onClick={() => navigate(PATH_GLOSSARY)}
            >
              Glossary
            </Button>
            <Button
              type={appView === 'accessGroups' ? 'primary' : 'default'}
              onClick={() => navigate(PATH_BUSINESS_GROUPS)}
            >
              Business Group Management
            </Button>
            {showPlatformNav ? (
              <Button
                type={appView === 'platformUsers' ? 'primary' : 'default'}
                onClick={() => navigate(PATH_PLATFORM)}
              >
                Platform administration
              </Button>
            ) : null}
            {authSession.kind === 'loading' ? (
              <Text style={{ color: 'rgba(183,192,223,0.75)' }}>Checking sign-in…</Text>
            ) : authSession.kind === 'oauth_off' ? null : authSession.kind === 'anonymous' ? (
              <Button type="primary" href="/oauth2/authorization/google">
                Sign in with Google
              </Button>
            ) : (
              <>
                <Text ellipsis style={{ maxWidth: 200, color: 'rgba(200,210,255,0.92)' }}>
                  {authSession.displayName}
                </Text>
                <Button type="default" href="/logout">
                  Sign out
                </Button>
              </>
            )}
          </Space>
        </Header>
        <Content
          style={{
            padding: 24,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
          }}
        >
          {appView === 'accessGroups' ? (
            <Card
              styles={{ body: { padding: 20 } }}
              style={{
                width: '100%',
                maxWidth: '100%',
                border: '1px solid rgba(255,255,255,0.1)',
                boxShadow: '0 18px 50px rgba(0,0,0,0.45)',
              }}
            >
              <AdminAccessPage />
            </Card>
          ) : null}
          {appView === 'platformUsers' ? (
            <Card
              styles={{ body: { padding: 20 } }}
              style={{
                width: '100%',
                maxWidth: '100%',
                border: '1px solid rgba(255,255,255,0.1)',
                boxShadow: '0 18px 50px rgba(0,0,0,0.45)',
              }}
            >
              <AdminUsersPage />
            </Card>
          ) : null}
          {appView === 'glossary' ? (
          <Card
            styles={{ body: { padding: 20 } }}
            style={{
              width: '100%',
              maxWidth: '100%',
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 18px 50px rgba(0,0,0,0.45)',
            }}
          >
            <Space direction="vertical" size="middle" style={{ width: '100%', maxWidth: '100%' }}>
              <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
                <Space.Compact style={{ maxWidth: 480, width: '100%' }}>
                  <Input
                    placeholder="Search term name, description, formula…"
                    value={qInput}
                    onChange={(e) => setQInput(e.target.value)}
                    onPressEnter={() => {
                      // typing Enter only updates the text; Apply button applies everything
                      setQ(qInput)
                    }}
                    allowClear
                  />
                </Space.Compact>
              </Space>
              <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
                <Space wrap>
                  <Select
                    mode="multiple"
                    style={{ minWidth: 240, maxWidth: 320 }}
                    placeholder="Domain codes (e.g. FIN, RISK)"
                    value={businessDomainDraft}
                    allowClear
                    showSearch
                    maxTagCount="responsive"
                    filterOption={false}
                    loading={businessDomainLoading}
                    options={selectOptions(businessDomainDraft, businessDomainOptions)}
                    onChange={(v) => setBusinessDomainDraft(v ?? [])}
                    onSearch={(text) => {
                      debouncedSearch('bd', async () => {
                        setBusinessDomainLoading(true)
                        try {
                          setBusinessDomainOptions(await fetchOptionList('business-domains', text))
                        } finally {
                          setBusinessDomainLoading(false)
                        }
                      })
                    }}
                  />
                  <Select
                    mode="multiple"
                    style={{ minWidth: 240, maxWidth: 320 }}
                    placeholder="All modules"
                    value={subModuleDraft}
                    allowClear
                    showSearch
                    maxTagCount="responsive"
                    filterOption={false}
                    loading={subModuleLoading}
                    options={selectOptions(subModuleDraft, subModuleOptions)}
                    onChange={(v) => setSubModuleDraft(v ?? [])}
                    onSearch={(text) => {
                      debouncedSearch('sm', async () => {
                        setSubModuleLoading(true)
                        try {
                          setSubModuleOptions(await fetchOptionList('sub-modules', text))
                        } finally {
                          setSubModuleLoading(false)
                        }
                      })
                    }}
                  />
                  <Select
                    mode="multiple"
                    style={{ minWidth: 240, maxWidth: 320 }}
                    placeholder="All owners"
                    value={ownerDraft}
                    allowClear
                    showSearch
                    maxTagCount="responsive"
                    filterOption={false}
                    loading={ownerLoading}
                    options={selectOptions(ownerDraft, ownerOptions)}
                    onChange={(v) => setOwnerDraft(v ?? [])}
                    onSearch={(text) => {
                      debouncedSearch('ow', async () => {
                        setOwnerLoading(true)
                        try {
                          setOwnerOptions(await fetchOptionList('owners', text))
                        } finally {
                          setOwnerLoading(false)
                        }
                      })
                    }}
                  />
                  <Select
                    mode="multiple"
                    style={{ minWidth: 200, maxWidth: 280 }}
                    placeholder="All status"
                    value={statusDraft}
                    allowClear
                    maxTagCount="responsive"
                    options={[
                      { value: 'active', label: 'active' },
                      { value: 'draft', label: 'draft' },
                      { value: 'deprecated', label: 'deprecated' },
                    ]}
                    onChange={(v) => setStatusDraft(v ?? [])}
                  />
                </Space>

                <Space>
                  <Button
                    type="primary"
                    onClick={() => {
                      setQ(qInput)
                      setBusinessDomain(businessDomainDraft)
                      setSubModule(subModuleDraft)
                      setOwner(ownerDraft)
                      setStatus(statusDraft)
                      setPage(1)
                    }}
                  >
                    Apply Search
                  </Button>
                  <Button
                    onClick={() => {
                      setQInput('')
                      setQ('')
                      setBusinessDomainDraft([])
                      setSubModuleDraft([])
                      setOwnerDraft([])
                      setStatusDraft([])
                      setBusinessDomain([])
                      setSubModule([])
                      setOwner([])
                      setStatus([])
                      setPage(1)
                    }}
                  >
                    Reset All
                  </Button>
                </Space>
              </Space>

              {error ? <Text type="danger">{error}</Text> : null}
              <Table<GlossaryTermRow>
                rowKey="id"
                loading={loading}
                columns={columns}
                dataSource={rows}
                tableLayout="fixed"
                style={{ width: '100%' }}
                pagination={{
                  current: page,
                  pageSize,
                  total,
                  showSizeChanger: true,
                  pageSizeOptions: [10, 20, 50],
                  showTotal: (t) => `Total ${t}`,
                }}
                onChange={onTableChange}
              />
            </Space>
          </Card>
          ) : null}
        </Content>
      </Layout>
    </ConfigProvider>
  )
}
