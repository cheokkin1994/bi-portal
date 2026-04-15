import { useCallback, useEffect, useState } from 'react'
import {
  Button,
  Card,
  ConfigProvider,
  Input,
  Layout,
  Space,
  Table,
  Tag,
  Typography,
  theme,
} from 'antd'
import type { TableProps } from 'antd'
import zhTW from 'antd/locale/zh_TW'

const { Header, Content } = Layout
const { Title, Text } = Typography

type GlossaryTermRow = {
  id: number
  name: string
  englishName: string
  businessDomain: string
  subModule?: string
  owner: string
  description?: string
  formula?: string
  sqlInfo?: string
  status: string
  approvalStatus: string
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
  'businessDomain',
  'owner',
  'status',
  'updatedAt',
] as const

type SortField = (typeof SORT_FIELDS)[number]

function isSortField(v: string): v is SortField {
  return (SORT_FIELDS as readonly string[]).includes(v)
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

async function fetchTerms(params: URLSearchParams): Promise<PageResponse<GlossaryTermRow>> {
  const response = await fetch(`/api/glossary/terms?${params.toString()}`)
  if (!response.ok) {
    throw new Error(`Request failed: HTTP ${response.status}`)
  }
  return response.json() as Promise<PageResponse<GlossaryTermRow>>
}

export default function App() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<GlossaryTermRow[]>([])
  const [total, setTotal] = useState(0)
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sortBy, setSortBy] = useState<SortField>('updatedAt')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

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
  }, [page, pageSize, q, sortBy, sortOrder])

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
      title: 'Business domain',
      dataIndex: 'businessDomain',
      key: 'businessDomain',
      minWidth: 120,
      ellipsis: true,
      sorter: true,
      sortOrder:
        sortBy === 'businessDomain'
          ? sortOrder === 'asc'
            ? 'ascend'
            : 'descend'
          : null,
    },
    {
      title: 'Sub-module',
      dataIndex: 'subModule',
      key: 'subModule',
      minWidth: 140,
      ellipsis: true,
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
            paddingInline: 24,
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <Title level={4} style={{ color: '#fff', margin: 0, fontWeight: 600 }}>
            Business Glossary
          </Title>
        </Header>
        <Content
          style={{
            padding: 24,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
          }}
        >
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
                    placeholder="Search term name, business domain, owner…"
                    value={qInput}
                    onChange={(e) => setQInput(e.target.value)}
                    onPressEnter={() => {
                      setQ(qInput)
                      setPage(1)
                    }}
                    allowClear
                  />
                  <Button
                    type="primary"
                    onClick={() => {
                      setQ(qInput)
                      setPage(1)
                    }}
                  >
                    Search
                  </Button>
                </Space.Compact>
                <Text type="secondary">API: same origin / proxy to :8080</Text>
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
        </Content>
      </Layout>
    </ConfigProvider>
  )
}
