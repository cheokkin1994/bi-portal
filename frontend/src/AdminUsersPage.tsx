import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Typography,
  message,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  CODE_FIELD_HINT,
  CODE_VALIDATION_MESSAGE,
  isValidStableCode,
  suggestStableCodeFromLabel,
} from './stableCodeField'
import { formatUtcLabel } from './formatUtc'

const { Text, Title } = Typography

const groupCodeFormRules = [
  { required: true, message: 'Required' },
  () => ({
    validator(_: unknown, value: string | undefined) {
      if (!value?.trim()) return Promise.resolve()
      if (!isValidStableCode(value)) return Promise.reject(new Error(CODE_VALIDATION_MESSAGE))
      return Promise.resolve()
    },
  }),
]

type UserSummary = {
  id: number
  username: string
  internalUserId?: string
  displayName: string
  globalAdmin: boolean
  email?: string | null
  identityProvider?: string | null
  externalSubject?: string | null
  externalTenantId?: string | null
}

type GroupSummary = {
  id: number
  code: string
  name: string
  description?: string | null
  ownerUserId?: number | null
  ownerDisplayName?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

type AuditEventRow = {
  id: number
  at: string
  actorUserId?: number | null
  actorLabel?: string | null
  requestId?: string | null
  ip?: string | null
  action: string
  resourceType: string
  resourceId?: string | null
  summary?: string | null
  detailsJson?: string | null
}

const EM_DASH = '—'

function UserIdentityCell({ u }: { u: UserSummary }) {
  return (
    <Space direction="vertical" size={2} style={{ maxWidth: 340 }}>
      <div style={{ fontSize: 12, lineHeight: 1.45 }}>
        <Text type="secondary">External ID: </Text>
        <Text>{u.externalSubject ?? EM_DASH}</Text>
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.45 }}>
        <Text type="secondary">Tenant: </Text>
        <Text>{u.externalTenantId ?? EM_DASH}</Text>
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.45 }}>
        <Text type="secondary">Identity provider: </Text>
        <Text>{u.identityProvider ?? EM_DASH}</Text>
      </div>
      {u.email ? (
        <div style={{ fontSize: 12, lineHeight: 1.45 }}>
          <Text type="secondary">Email: </Text>
          <Text>{u.email}</Text>
        </div>
      ) : null}
    </Space>
  )
}

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!res.ok) {
    const t = await res.text()
    throw new Error(t || `HTTP ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserSummary[]>([])
  const [groups, setGroups] = useState<GroupSummary[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [loadingGroups, setLoadingGroups] = useState(false)
  const [userQuery, setUserQuery] = useState('')
  const [groupQuery, setGroupQuery] = useState('')
  const [auditQuery, setAuditQuery] = useState('')
  const [auditEvents, setAuditEvents] = useState<AuditEventRow[]>([])
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [createForm] = Form.useForm<{
    internalUserId: string
    displayName: string
    email?: string
    globalAdmin: boolean
  }>()
  const [editForm] = Form.useForm<{
    displayName: string
    email?: string
    globalAdmin: boolean
  }>()
  const [editUserOpen, setEditUserOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null)
  const [editSaving, setEditSaving] = useState(false)

  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [groupModalMode, setGroupModalMode] = useState<'create' | 'edit'>('create')
  const [editingGroup, setEditingGroup] = useState<GroupSummary | null>(null)
  const [groupSaving, setGroupSaving] = useState(false)
  const [groupForm] = Form.useForm<{
    code: string
    name: string
    description?: string
    ownerUserId?: number | null
  }>()

  const loadUsers = useCallback(async () => {
    const data = await jsonFetch<UserSummary[]>('/api/access/users')
    setUsers(data)
  }, [])

  const loadGroups = useCallback(async () => {
    const data = await jsonFetch<GroupSummary[]>('/api/access/groups')
    setGroups(data)
  }, [])

  const loadAuditEvents = useCallback(async (q?: string) => {
    const params = new URLSearchParams({ limit: '500' })
    const t = (q ?? '').trim()
    if (t) params.set('q', t)
    const data = await jsonFetch<AuditEventRow[]>(`/api/access/audit-events?${params.toString()}`)
    setAuditEvents(data)
  }, [])

  useEffect(() => {
    void (async () => {
      try {
        setLoadingUsers(true)
        await loadUsers()
      } catch (e) {
        message.error(e instanceof Error ? e.message : 'Load failed')
      } finally {
        setLoadingUsers(false)
      }
    })()
  }, [loadUsers])

  useEffect(() => {
    void (async () => {
      try {
        setLoadingGroups(true)
        await loadGroups()
      } catch (e) {
        message.error(e instanceof Error ? e.message : 'Load groups failed')
      } finally {
        setLoadingGroups(false)
      }
    })()
  }, [loadGroups])

  const refreshGroups = useCallback(async () => {
    try {
      setLoadingGroups(true)
      await loadGroups()
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Load groups failed')
    } finally {
      setLoadingGroups(false)
    }
  }, [loadGroups])

  const refreshAudit = useCallback(async () => {
    try {
      setLoadingAudit(true)
      await loadAuditEvents(auditQuery)
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Load audit log failed')
    } finally {
      setLoadingAudit(false)
    }
  }, [loadAuditEvents, auditQuery])

  const onCreateUser = async () => {
    try {
      const v = await createForm.validateFields()
      const emailTrim = v.email?.trim()
      await jsonFetch<UserSummary>('/api/access/users', {
        method: 'POST',
        body: JSON.stringify({
          internalUserId: v.internalUserId.trim(),
          displayName: v.displayName.trim(),
          globalAdmin: v.globalAdmin ?? false,
          ...(emailTrim ? { email: emailTrim } : {}),
        }),
      })
      message.success('User created')
      createForm.resetFields()
      await loadUsers()
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return
      message.error(e instanceof Error ? e.message : 'Create user failed')
    }
  }

  const openEditUser = (u: UserSummary) => {
    setEditingUser(u)
    editForm.setFieldsValue({
      displayName: u.displayName,
      email: u.email ?? '',
      globalAdmin: u.globalAdmin,
    })
    setEditUserOpen(true)
  }

  const saveEditUser = async () => {
    if (!editingUser) return
    try {
      const v = await editForm.validateFields()
      setEditSaving(true)
      const emailTrim = v.email?.trim()
      await jsonFetch<UserSummary>(`/api/access/users/${editingUser.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          displayName: v.displayName.trim(),
          email: emailTrim ? emailTrim : null,
          globalAdmin: v.globalAdmin ?? false,
        }),
      })
      message.success('User updated')
      setEditUserOpen(false)
      setEditingUser(null)
      await loadUsers()
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return
      message.error(e instanceof Error ? e.message : 'Update failed')
    } finally {
      setEditSaving(false)
    }
  }

  const groupCodeManualRef = useRef(false)

  const openCreateGroup = () => {
    setGroupModalMode('create')
    setEditingGroup(null)
    groupCodeManualRef.current = false
    groupForm.resetFields()
    void loadUsers()
    setGroupModalOpen(true)
  }

  const openEditGroup = (g: GroupSummary) => {
    setGroupModalMode('edit')
    setEditingGroup(g)
    void loadUsers()
    groupForm.setFieldsValue({
      code: g.code,
      name: g.name,
      description: g.description ?? '',
      ownerUserId: g.ownerUserId ?? undefined,
    })
    setGroupModalOpen(true)
  }

  const saveGroupModal = async () => {
    try {
      const v = await groupForm.validateFields()
      setGroupSaving(true)
      if (groupModalMode === 'create') {
        await jsonFetch<GroupSummary>('/api/access/groups', {
          method: 'POST',
          body: JSON.stringify({
            code: v.code.trim(),
            name: v.name.trim(),
            description: v.description?.trim() || null,
            ownerUserId: v.ownerUserId,
          }),
        })
        message.success('Business group created')
      } else if (editingGroup) {
        await jsonFetch<GroupSummary>(`/api/access/groups/${editingGroup.id}/platform`, {
          method: 'PUT',
          body: JSON.stringify({
            name: v.name.trim(),
            description: v.description?.trim() || null,
            ownerUserId: v.ownerUserId ?? null,
          }),
        })
        message.success('Business group updated')
      }
      setGroupModalOpen(false)
      setEditingGroup(null)
      await refreshGroups()
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return
      message.error(e instanceof Error ? e.message : 'Save group failed')
    } finally {
      setGroupSaving(false)
    }
  }

  const deleteGroup = async (g: GroupSummary) => {
    try {
      await jsonFetch(`/api/access/groups/${g.id}`, { method: 'DELETE' })
      message.success(`Deleted “${g.name}”`)
      await refreshGroups()
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Delete failed')
    }
  }

  const userColumns: ColumnsType<UserSummary> = [
    {
      title: 'User ID',
      dataIndex: 'id',
      key: 'id',
      width: 96,
      sorter: (a, b) => a.id - b.id,
      render: (id: number) => (
        <Text code style={{ fontSize: 13 }}>
          {id}
        </Text>
      ),
    },
    {
      title: 'Internal user ID',
      key: 'internal',
      width: 140,
      sorter: (a, b) =>
        (a.internalUserId ?? a.username).localeCompare(b.internalUserId ?? b.username, undefined, { numeric: true }),
      render: (_, r) => (
        <Text code style={{ fontSize: 13 }}>
          {r.internalUserId ?? r.username}
        </Text>
      ),
    },
    {
      title: 'Display name',
      dataIndex: 'displayName',
      key: 'displayName',
      width: 200,
      sorter: (a, b) => a.displayName.localeCompare(b.displayName, undefined, { numeric: true }),
      render: (v: string) => <div style={{ fontWeight: 500 }}>{v}</div>,
    },
    {
      title: 'Email (notifications)',
      key: 'email',
      width: 220,
      ellipsis: true,
      sorter: (a, b) => (a.email ?? '').localeCompare(b.email ?? '', undefined, { numeric: true }),
      render: (_, r) =>
        r.email ? (
          <Text ellipsis={{ tooltip: r.email }} style={{ fontSize: 12 }}>
            {r.email}
          </Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {EM_DASH}
          </Text>
        ),
    },
    {
      title: 'Platform Admin',
      dataIndex: 'globalAdmin',
      key: 'globalAdmin',
      width: 120,
      render: (v: boolean) => (v ? 'Yes' : 'No'),
      filters: [
        { text: 'Yes', value: 'true' },
        { text: 'No', value: 'false' },
      ],
      onFilter: (value, record) => String(record.globalAdmin) === String(value),
    },
    {
      title: 'Identity (IdP)',
      key: 'identity',
      render: (_, r) => <UserIdentityCell u={r} />,
    },
    {
      title: '',
      key: 'act',
      width: 100,
      fixed: 'right',
      render: (_, r) => (
        <Button type="link" onClick={() => openEditUser(r)}>
          Edit
        </Button>
      ),
    },
  ]

  const groupColumns: ColumnsType<GroupSummary> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 72,
      sorter: (a, b) => a.id - b.id,
      render: (id: number) => (
        <Text code style={{ fontSize: 13 }}>
          {id}
        </Text>
      ),
    },
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      sorter: (a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }),
      render: (c: string) => (
        <Text code style={{ fontSize: 13 }}>
          {c}
        </Text>
      ),
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      sorter: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      sorter: (a, b) => (a.description ?? '').localeCompare(b.description ?? '', undefined, { numeric: true }),
      render: (d: string | null | undefined) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {d?.trim() ? d : EM_DASH}
        </Text>
      ),
    },
    {
      title: 'Owner',
      key: 'owner',
      width: 200,
      ellipsis: true,
      sorter: (a, b) => (a.ownerDisplayName ?? '').localeCompare(b.ownerDisplayName ?? '', undefined, { numeric: true }),
      render: (_, g) => g.ownerDisplayName ?? EM_DASH,
    },
    {
      title: 'Created (UTC)',
      key: 'createdAt',
      width: 186,
      sorter: (a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''),
      render: (_, g) => (
        <Text code style={{ fontSize: 12 }}>
          {formatUtcLabel(g.createdAt)}
        </Text>
      ),
    },
    {
      title: 'Updated (UTC)',
      key: 'updatedAt',
      width: 186,
      sorter: (a, b) => (a.updatedAt ?? '').localeCompare(b.updatedAt ?? ''),
      render: (_, g) => (
        <Text code style={{ fontSize: 12 }}>
          {formatUtcLabel(g.updatedAt)}
        </Text>
      ),
    },
    {
      title: '',
      key: 'act',
      width: 200,
      fixed: 'right',
      render: (_, g) => (
        <Space>
          <Button type="link" onClick={() => openEditGroup(g)}>
            Edit
          </Button>
          <Popconfirm
            title="Delete this business group?"
            description="Removes the group and all its memberships. This cannot be undone."
            onConfirm={() => void deleteGroup(g)}
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Button type="link" danger>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const userOptions = users.map((u) => ({
    value: u.id,
    label: `${u.displayName} (${u.internalUserId ?? u.username})`,
  }))

  const filteredUsers = useMemo(() => {
    const raw = userQuery.trim().toLowerCase()
    if (!raw) return users
    const tokens = raw.split(/\s+/).filter(Boolean)
    return users.filter((u) => {
      const internal = (u.internalUserId ?? u.username).toLowerCase()
      const name = u.displayName.toLowerCase()
      const email = (u.email ?? '').toLowerCase()
      const idStr = String(u.id)
      return tokens.every((t) => internal.includes(t) || name.includes(t) || email.includes(t) || idStr.includes(t))
    })
  }, [users, userQuery])

  const filteredGroups = useMemo(() => {
    const raw = groupQuery.trim().toLowerCase()
    if (!raw) return groups
    const tokens = raw.split(/\s+/).filter(Boolean)
    return groups.filter((g) => {
      const code = g.code.toLowerCase()
      const name = g.name.toLowerCase()
      const desc = (g.description ?? '').toLowerCase()
      const owner = (g.ownerDisplayName ?? '').toLowerCase()
      const ownerId = g.ownerUserId != null ? String(g.ownerUserId) : ''
      const created = (g.createdAt ?? '').toLowerCase()
      const updated = (g.updatedAt ?? '').toLowerCase()
      const idStr = String(g.id)
      return tokens.every(
        (t) =>
          code.includes(t) ||
          name.includes(t) ||
          desc.includes(t) ||
          owner.includes(t) ||
          ownerId.includes(t) ||
          created.includes(t) ||
          updated.includes(t) ||
          idStr.includes(t),
      )
    })
  }, [groups, groupQuery])

  const filteredAuditEvents = useMemo(() => {
    // server already filters by q; this keeps UI responsive if user types without reloading
    const raw = auditQuery.trim().toLowerCase()
    if (!raw) return auditEvents
    const tokens = raw.split(/\s+/).filter(Boolean)
    return auditEvents.filter((e) => {
      const hay = [
        String(e.id),
        e.at,
        e.actorLabel ?? '',
        e.action,
        e.resourceType,
        e.resourceId ?? '',
        e.summary ?? '',
        e.requestId ?? '',
        e.ip ?? '',
      ]
        .join(' ')
        .toLowerCase()
      return tokens.every((t) => hay.includes(t))
    })
  }, [auditEvents, auditQuery])

  const auditColumns: ColumnsType<AuditEventRow> = [
    {
      title: 'At (UTC)',
      dataIndex: 'at',
      key: 'at',
      width: 190,
      sorter: (a, b) => a.at.localeCompare(b.at),
      render: (v: string) => <Text code style={{ fontSize: 12 }}>{v}</Text>,
    },
    {
      title: 'Actor',
      key: 'actor',
      width: 220,
      ellipsis: true,
      sorter: (a, b) => (a.actorLabel ?? '').localeCompare(b.actorLabel ?? ''),
      render: (_, e) =>
        e.actorLabel ? (
          <span>
            {e.actorLabel}
            {e.actorUserId != null ? (
              <Text type="secondary" style={{ marginLeft: 8 }} code>
                user #{e.actorUserId}
              </Text>
            ) : null}
          </span>
        ) : (
          <Text type="secondary">{EM_DASH}</Text>
        ),
    },
    {
      title: 'Action',
      dataIndex: 'action',
      key: 'action',
      width: 170,
      sorter: (a, b) => a.action.localeCompare(b.action),
      render: (v: string) => <Text code style={{ fontSize: 12 }}>{v}</Text>,
    },
    {
      title: 'Resource',
      key: 'res',
      width: 240,
      sorter: (a, b) =>
        `${a.resourceType}/${a.resourceId ?? ''}`.localeCompare(`${b.resourceType}/${b.resourceId ?? ''}`),
      render: (_, e) => (
        <Text code style={{ fontSize: 12 }}>
          {e.resourceType}
          {e.resourceId ? `/${e.resourceId}` : ''}
        </Text>
      ),
    },
    {
      title: 'Summary',
      dataIndex: 'summary',
      key: 'summary',
      ellipsis: true,
      render: (v: string | null | undefined) => (v?.trim() ? v : <Text type="secondary">{EM_DASH}</Text>),
    },
    {
      title: 'Request',
      key: 'req',
      width: 260,
      ellipsis: true,
      render: (_, e) => (
        <Space size={6}>
          <Text code style={{ fontSize: 12 }}>
            {e.requestId ?? EM_DASH}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {e.ip ?? ''}
          </Text>
        </Space>
      ),
    },
  ]

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={4} style={{ color: '#fff', marginBottom: 8 }}>
          Global Setting
        </Title>
        <Text type="secondary">
          Manage <Text strong>platform users</Text> (display name, email, platform admin flag) and{' '}
          <Text strong>business groups</Text> (create, designated owner, rename, delete). Membership per group is
          managed under <Text strong>Information Management</Text>.
        </Text>
      </div>

      <Tabs
        defaultActiveKey="users"
        items={[
          {
            key: 'users',
            label: 'Users',
            children: (
              <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <Card title="Create User" styles={{ title: { color: 'rgba(255,255,255,0.85)' } }}>
                  <Form
                    form={createForm}
                    layout="vertical"
                    style={{ maxWidth: 420 }}
                    initialValues={{ globalAdmin: false }}
                  >
                    <Form.Item
                      name="internalUserId"
                      label="Internal user ID"
                      rules={[{ required: true, message: 'Required' }]}
                      extra="Unique handle for login and APIs, e.g. alice"
                    >
                      <Input placeholder="e.g. alice" autoComplete="off" />
                    </Form.Item>
                    <Form.Item
                      name="displayName"
                      label="Display name"
                      rules={[{ required: true, message: 'Required' }]}
                      extra="Shown in the UI, e.g. Alice Chan"
                    >
                      <Input placeholder="e.g. Alice Chan" />
                    </Form.Item>
                    <Form.Item
                      name="email"
                      label="Email (notifications)"
                      rules={[{ type: 'email', message: 'Enter a valid email' }]}
                      extra="Optional for LOCAL users; used for notifications."
                    >
                      <Input type="email" placeholder="name@company.com" autoComplete="email" />
                    </Form.Item>
                    <Form.Item name="globalAdmin" label="Platform Admin" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                    <Form.Item>
                      <Button type="primary" onClick={() => void onCreateUser()}>
                        Create user
                      </Button>
                    </Form.Item>
                  </Form>
                </Card>

                <Card title="All Users" styles={{ title: { color: 'rgba(255,255,255,0.85)' } }}>
                  <Space direction="vertical" size="small" style={{ width: '100%' }}>
                    <Space wrap align="center" style={{ width: '100%', justifyContent: 'space-between' }}>
                      <Input
                        allowClear
                        placeholder="Filter users: internal ID, display name, email, or user ID (space = all terms)"
                        value={userQuery}
                        onChange={(e) => setUserQuery(e.target.value)}
                        style={{ minWidth: 320, maxWidth: 560 }}
                      />
                      <Text type="secondary">
                        {filteredUsers.length} of {users.length}
                      </Text>
                    </Space>
                  </Space>
                  <Table<UserSummary>
                    rowKey={(r) => String(r.id)}
                    loading={loadingUsers}
                    columns={userColumns}
                    dataSource={filteredUsers}
                    pagination={false}
                    scroll={{ x: 1320 }}
                  />
                </Card>
              </Space>
            ),
          },
          {
            key: 'groups',
            label: 'Business Groups',
            children: (
              <Card
                title="Business Groups"
                styles={{ title: { color: 'rgba(255,255,255,0.85)' } }}
                extra={
                  <Button type="primary" onClick={() => void openCreateGroup()}>
                    New Group
                  </Button>
                }
              >
                <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                  <Space wrap align="center" style={{ width: '100%', justifyContent: 'space-between' }}>
                    <Input
                      allowClear
                      placeholder="Filter groups: code, name, owner, description, dates, or ID (space = all terms)"
                      value={groupQuery}
                      onChange={(e) => setGroupQuery(e.target.value)}
                      style={{ minWidth: 320, maxWidth: 620 }}
                    />
                    <Text type="secondary">
                      {filteredGroups.length} of {groups.length}
                    </Text>
                  </Space>
                  <Button size="small" onClick={() => void refreshGroups()} loading={loadingGroups}>
                    Refresh list
                  </Button>
                  <Table<GroupSummary>
                    rowKey={(r) => String(r.id)}
                    loading={loadingGroups}
                    columns={groupColumns}
                    dataSource={filteredGroups}
                    pagination={false}
                    scroll={{ x: 1400 }}
                  />
                </Space>
              </Card>
            ),
          },
          {
            key: 'audit',
            label: 'Audit Log',
            children: (
              <Card
                title="Audit Log"
                styles={{ title: { color: 'rgba(255,255,255,0.85)' } }}
                extra={
                  <Button
                    onClick={() => void refreshAudit()}
                    loading={loadingAudit}
                  >
                    Refresh
                  </Button>
                }
              >
                <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                  <Text type="secondary">
                    Records admin operations (create/update/delete users, business groups, and memberships). Until login
                    is implemented, the actor can be empty, or supplied via request headers.
                  </Text>
                  <Space wrap align="center" style={{ width: '100%', justifyContent: 'space-between' }}>
                    <Input
                      allowClear
                      placeholder="Filter audit: action, actor, resource, summary, request id… (space = all terms)"
                      value={auditQuery}
                      onChange={(e) => setAuditQuery(e.target.value)}
                      style={{ minWidth: 320, maxWidth: 680 }}
                    />
                    <Text type="secondary">
                      {filteredAuditEvents.length} of {auditEvents.length}
                    </Text>
                  </Space>
                  <Button size="small" onClick={() => void loadAuditEvents(auditQuery)} loading={loadingAudit}>
                    Reload from server (applies filter)
                  </Button>
                  <Table<AuditEventRow>
                    rowKey={(r) => String(r.id)}
                    loading={loadingAudit}
                    columns={auditColumns}
                    dataSource={filteredAuditEvents}
                    pagination={{ pageSize: 50, showSizeChanger: true }}
                    scroll={{ x: 1280, y: 520 }}
                  />
                </Space>
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={editingUser ? `Edit user #${editingUser.id}` : 'Edit user'}
        open={editUserOpen}
        onOk={() => void saveEditUser()}
        onCancel={() => {
          setEditUserOpen(false)
          setEditingUser(null)
        }}
        confirmLoading={editSaving}
        destroyOnClose
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item label="Internal user ID">
            <Input disabled value={editingUser?.internalUserId ?? editingUser?.username ?? ''} />
          </Form.Item>
          <Form.Item name="displayName" label="Display name" rules={[{ required: true, message: 'Required' }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="email"
            label="Email (notifications)"
            rules={[{ type: 'email', message: 'Enter a valid email' }]}
          >
            <Input type="email" allowClear />
          </Form.Item>
          <Form.Item name="globalAdmin" label="Platform Admin" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={groupModalMode === 'create' ? 'New business group' : `Edit business group`}
        open={groupModalOpen}
        onOk={() => void saveGroupModal()}
        onCancel={() => {
          setGroupModalOpen(false)
          setEditingGroup(null)
        }}
        confirmLoading={groupSaving}
        width={520}
        destroyOnClose
      >
        <Form form={groupForm} layout="vertical" style={{ marginTop: 12 }}>
          {groupModalMode === 'create' ? (
            <Form.Item
              name="code"
              label="Code (unique, immutable)"
              rules={groupCodeFormRules}
              extra={
                <>
                  {CODE_FIELD_HINT}{' '}
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0, height: 'auto', fontSize: 12 }}
                    onClick={() => {
                      const name = groupForm.getFieldValue('name') as string | undefined
                      groupForm.setFieldsValue({ code: suggestStableCodeFromLabel(name ?? '') })
                      groupCodeManualRef.current = false
                    }}
                  >
                    Suggest from display name
                  </Button>
                </>
              }
            >
              <Input
                placeholder="e.g. acme_corp"
                autoComplete="off"
                onChange={() => {
                  groupCodeManualRef.current = true
                }}
              />
            </Form.Item>
          ) : (
            <Form.Item label="Code (read-only)" extra={CODE_FIELD_HINT}>
              <Input disabled value={editingGroup?.code ?? ''} />
            </Form.Item>
          )}
          <Form.Item name="name" label="Display name" rules={[{ required: true, message: 'Required' }]}>
            <Input
              onChange={(e) => {
                if (groupModalMode !== 'create') return
                if (groupCodeManualRef.current) return
                groupForm.setFieldsValue({ code: suggestStableCodeFromLabel(e.target.value) })
              }}
            />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={3} allowClear />
          </Form.Item>
          <Form.Item
            name="ownerUserId"
            label="Designated owner"
            rules={groupModalMode === 'create' ? [{ required: true, message: 'Designated owner is required' }] : undefined}
            extra={
              groupModalMode === 'create'
                ? 'Required. This sets the designated owner for the group. Information Management only adds Business Group Analyst memberships, not owner.'
                : 'Updates the designated owner. Analyst roles in a group are managed under Information Management → Members & Roles.'
            }
          >
            <Select
              allowClear={groupModalMode !== 'create'}
              placeholder={
                groupModalMode === 'create'
                  ? 'Select designated owner'
                  : 'Select designated owner (optional)'
              }
              options={userOptions}
              showSearch
              optionFilterProp="label"
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  )
}
