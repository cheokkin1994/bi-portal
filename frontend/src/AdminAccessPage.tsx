import { useCallback, useEffect, useMemo, useState, type Key } from 'react'
import {
  Alert,
  Button,
  Card,
  Input,
  List,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { TableRowSelection } from 'antd/es/table/interface'

const { Text, Title } = Typography

type GroupSummary = {
  id: number
  code: string
  name: string
  description?: string | null
  createdByUserId?: number | null
  createdByDisplayName?: string | null
  ownerUserId?: number | null
  ownerDisplayName?: string | null
}
type UserSummary = {
  id: number
  username: string
  /** Same as username; from API for clarity */
  internalUserId?: string
  displayName: string
  globalAdmin: boolean
  email?: string | null
  identityProvider?: string | null
  externalSubject?: string | null
  externalTenantId?: string | null
}
type MemberRow = {
  membershipId: number
  userId: number
  username: string
  internalUserId?: string
  displayName: string
  role: string
  /** Platform-wide admin; group role does not cap global rights */
  platformAdmin?: boolean
}

type DisplayRow = MemberRow & { isPendingAdd: boolean }

/** Roles stored in group_memberships — elevated only; everyone else has implicit view access. */
const ELEVATED_GROUP_ROLES = [
  { value: 'BUSINESS_GROUP_OWNER', label: 'Business Group Owner' },
  { value: 'BUSINESS_GROUP_ANALYST', label: 'Business Group Analyst' },
] as const

function roleLabel(role: string) {
  const fromElevated = ELEVATED_GROUP_ROLES.find((r) => r.value === role)?.label
  if (fromElevated) return fromElevated
  if (role === 'VIEWER') return 'Viewer (legacy)'
  return role
}

function selectOptionsForMemberRole(serverRole: string | undefined, effectiveRole: string, isPendingAdd: boolean) {
  const elevated = ELEVATED_GROUP_ROLES.map((r) => ({ value: r.value, label: r.label }))
  if (isPendingAdd) return elevated
  const legacy = serverRole === 'VIEWER' || effectiveRole === 'VIEWER'
  if (legacy) {
    return [
      {
        value: 'VIEWER',
        label: 'Viewer (legacy) — upgrade to Owner/Analyst or Remove',
      },
      ...elevated,
    ]
  }
  return elevated
}

const EM_DASH = '—'

function internalLoginId(u: UserSummary | undefined, fallbackUsername?: string): string {
  return (u?.internalUserId ?? u?.username ?? fallbackUsername ?? '').trim()
}

function userExternalTail(u: UserSummary | undefined): string {
  const parts: string[] = []
  if (u?.externalSubject) parts.push(`External ID ${u.externalSubject}`)
  if (u?.externalTenantId) parts.push(`Tenant ${u.externalTenantId}`)
  if (!u?.externalSubject && u?.identityProvider) parts.push(`IdP ${u.identityProvider}`)
  return parts.join(' · ')
}

function UserIdentityCell({ u }: { u: UserSummary | undefined }) {
  return (
    <Space direction="vertical" size={2} style={{ maxWidth: 340 }}>
      <div style={{ fontSize: 12, lineHeight: 1.45 }}>
        <Text type="secondary">External ID: </Text>
        <Text>{u?.externalSubject ?? EM_DASH}</Text>
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.45 }}>
        <Text type="secondary">Tenant: </Text>
        <Text>{u?.externalTenantId ?? EM_DASH}</Text>
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.45 }}>
        <Text type="secondary">Identity provider: </Text>
        <Text>{u?.identityProvider ?? EM_DASH}</Text>
      </div>
      {u?.email ? (
        <div style={{ fontSize: 12, lineHeight: 1.45 }}>
          <Text type="secondary">Email (notifications): </Text>
          <Text>{u.email}</Text>
        </div>
      ) : null}
    </Space>
  )
}

function previewUserFullLine(
  userId: number,
  u: UserSummary | undefined,
  fallback?: { displayName: string; username: string }
): string {
  const display = u?.displayName ?? fallback?.displayName ?? `User #${userId}`
  const internal = internalLoginId(u, fallback?.username)
  const chunks: string[] = [display]
  if (internal) chunks.push(`internal ${internal}`)
  chunks.push(`User ID ${u?.id ?? userId}`)
  const tail = userExternalTail(u)
  if (tail) chunks.push(tail)
  return chunks.join(' · ')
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

export default function AdminAccessPage() {
  const [groups, setGroups] = useState<GroupSummary[]>([])
  const [users, setUsers] = useState<UserSummary[]>([])
  const [groupId, setGroupId] = useState<number | null>(null)
  const [serverMembers, setServerMembers] = useState<MemberRow[]>([])
  /** role overrides for existing server members (userId -> role) */
  const [roleDraft, setRoleDraft] = useState<Record<number, string>>({})
  const [pendingAdds, setPendingAdds] = useState<{ userId: number; role: string }[]>([])
  const [pendingRemoves, setPendingRemoves] = useState<Set<number>>(() => new Set())
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [bulkRoleKey, setBulkRoleKey] = useState(0)
  const [memberFilterQuery, setMemberFilterQuery] = useState('')
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([])
  const [candidateSearchQuery, setCandidateSearchQuery] = useState('')
  const [selectedCandidateKeys, setSelectedCandidateKeys] = useState<Key[]>([])
  const [defaultAddRole, setDefaultAddRole] = useState<string>('BUSINESS_GROUP_ANALYST')
  const [accessTab, setAccessTab] = useState<'settings' | 'members'>('members')
  const [settingsName, setSettingsName] = useState('')
  const [settingsDescription, setSettingsDescription] = useState('')
  const [settingsSaving, setSettingsSaving] = useState(false)

  const selectedGroup = useMemo(() => groups.find((g) => g.id === groupId) ?? null, [groups, groupId])

  const resetDrafts = useCallback(() => {
    setRoleDraft({})
    setPendingAdds([])
    setPendingRemoves(new Set())
    setBulkRoleKey((k) => k + 1)
    setSelectedRowKeys([])
    setMemberFilterQuery('')
    setCandidateSearchQuery('')
    setSelectedCandidateKeys([])
    setDefaultAddRole('BUSINESS_GROUP_ANALYST')
  }, [])

  const loadGroups = useCallback(async () => {
    const data = await jsonFetch<GroupSummary[]>('/api/access/groups')
    setGroups(data)
    setGroupId((prev) => {
      if (prev != null && data.some((g) => g.id === prev)) return prev
      return data[0]?.id ?? null
    })
  }, [])

  const loadUsers = useCallback(async () => {
    const data = await jsonFetch<UserSummary[]>('/api/access/users')
    setUsers(data)
  }, [])

  const loadMembers = useCallback(async (gid: number) => {
    const data = await jsonFetch<MemberRow[]>(`/api/access/groups/${gid}/members`)
    setServerMembers(data)
    resetDrafts()
  }, [resetDrafts])

  useEffect(() => {
    void (async () => {
      try {
        setLoading(true)
        await Promise.all([loadGroups(), loadUsers()])
      } catch (e) {
        message.error(e instanceof Error ? e.message : 'Load failed')
      } finally {
        setLoading(false)
      }
    })()
  }, [loadGroups, loadUsers])

  useEffect(() => {
    if (groupId == null) {
      setServerMembers([])
      resetDrafts()
      return
    }
    void (async () => {
      try {
        setLoading(true)
        await loadMembers(groupId)
      } catch (e) {
        message.error(e instanceof Error ? e.message : 'Load members failed')
      } finally {
        setLoading(false)
      }
    })()
  }, [groupId, loadMembers, resetDrafts])

  useEffect(() => {
    const g = groups.find((x) => x.id === groupId)
    if (!g) return
    setSettingsName(g.name)
    setSettingsDescription(g.description ?? '')
  }, [groupId, groups])

  const settingsDirty = useMemo(() => {
    if (!selectedGroup) return false
    const desc = (settingsDescription ?? '').trim()
    const sgDesc = (selectedGroup.description ?? '').trim()
    return settingsName.trim() !== selectedGroup.name.trim() || desc !== sgDesc
  }, [selectedGroup, settingsName, settingsDescription])

  const displayRows: DisplayRow[] = useMemo(() => {
    const rows: DisplayRow[] = []
    for (const m of serverMembers) {
      if (pendingRemoves.has(m.userId)) continue
      const role = roleDraft[m.userId] ?? m.role
      rows.push({ ...m, role, isPendingAdd: false })
    }
    for (const pa of pendingAdds) {
      const u = users.find((x) => x.id === pa.userId)
      if (!u) continue
      const role = roleDraft[pa.userId] ?? pa.role
      rows.push({
        membershipId: -pa.userId,
        userId: pa.userId,
        username: u.username,
        internalUserId: u.internalUserId ?? u.username,
        displayName: u.displayName,
        role,
        platformAdmin: u.globalAdmin,
        isPendingAdd: true,
      })
    }
    return rows
  }, [serverMembers, users, pendingAdds, pendingRemoves, roleDraft])

  const filteredDisplayRows = useMemo(() => {
    const raw = memberFilterQuery.trim().toLowerCase()
    if (!raw) return displayRows
    const tokens = raw.split(/\s+/).filter(Boolean)
    return displayRows.filter((r) => {
      const internal = (r.internalUserId ?? r.username).toLowerCase()
      const name = r.displayName.toLowerCase()
      const idStr = String(r.userId)
      return tokens.every((t) => internal.includes(t) || name.includes(t) || idStr.includes(t))
    })
  }, [displayRows, memberFilterQuery])

  const isDirty = useMemo(() => {
    if (pendingAdds.length > 0) return true
    if (pendingRemoves.size > 0) return true
    for (const m of serverMembers) {
      if (pendingRemoves.has(m.userId)) continue
      const r = roleDraft[m.userId] ?? m.role
      if (r !== m.role) return true
    }
    return false
  }, [serverMembers, pendingAdds.length, pendingRemoves, roleDraft])

  /** Human-readable diff matching the Save order (removals → role PUTs → new members). */
  const changePreview = useMemo(() => {
    const removes = [...pendingRemoves]
      .map((userId) => {
        const m = serverMembers.find((x) => x.userId === userId)
        const u = users.find((x) => x.id === userId)
        return {
          userId,
          label: previewUserFullLine(
            userId,
            u,
            m ? { displayName: m.displayName, username: m.username } : undefined
          ),
        }
      })
      .sort((a, b) => a.label.localeCompare(b.label))

    const roleChanges = serverMembers
      .filter((m) => !pendingRemoves.has(m.userId))
      .map((m) => {
        const to = roleDraft[m.userId] ?? m.role
        if (to === m.role) return null
        const u = users.find((x) => x.id === m.userId)
        return {
          userId: m.userId,
          label: previewUserFullLine(m.userId, u, {
            displayName: m.displayName,
            username: m.username,
          }),
          fromRole: m.role,
          toRole: to,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x != null)
      .sort((a, b) => a.label.localeCompare(b.label))

    const adds = pendingAdds
      .map((pa) => {
        const u = users.find((x) => x.id === pa.userId)
        const role = roleDraft[pa.userId] ?? pa.role
        return {
          userId: pa.userId,
          label: previewUserFullLine(pa.userId, u),
          role,
        }
      })
      .sort((a, b) => a.label.localeCompare(b.label))

    return { removes, roleChanges, adds }
  }, [serverMembers, users, pendingAdds, pendingRemoves, roleDraft])

  const displayedUserIds = useMemo(() => new Set(displayRows.map((r) => r.userId)), [displayRows])

  const availableCandidates = useMemo(
    () =>
      users
        .filter((u) => !displayedUserIds.has(u.id))
        .filter((u) => !u.globalAdmin),
    [users, displayedUserIds]
  )

  const isRowPlatformAdmin = (r: DisplayRow) =>
    r.platformAdmin ?? (users.find((x) => x.id === r.userId)?.globalAdmin ?? false)

  const filteredCandidates = useMemo(() => {
    const raw = candidateSearchQuery.trim().toLowerCase()
    if (!raw) return availableCandidates
    const tokens = raw.split(/\s+/).filter(Boolean)
    return availableCandidates.filter((u) => {
      const internal = (u.internalUserId ?? u.username).toLowerCase()
      const name = u.displayName.toLowerCase()
      const idStr = String(u.id)
      return tokens.every((t) => internal.includes(t) || name.includes(t) || idStr.includes(t))
    })
  }, [availableCandidates, candidateSearchQuery])

  const setRoleForUser = (userId: number, role: string, isPendingAdd: boolean) => {
    if (isPendingAdd) {
      setPendingAdds((prev) => prev.map((p) => (p.userId === userId ? { userId, role } : p)))
      setRoleDraft((d) => {
        const next = { ...d, [userId]: role }
        return next
      })
      return
    }
    const server = serverMembers.find((m) => m.userId === userId)
    if (server && role === server.role) {
      setRoleDraft((d) => {
        const next = { ...d }
        delete next[userId]
        return next
      })
    } else {
      setRoleDraft((d) => ({ ...d, [userId]: role }))
    }
  }

  const onRemove = (userId: number, isPendingAdd: boolean) => {
    if (isPendingAdd) {
      setPendingAdds((prev) => prev.filter((p) => p.userId !== userId))
      setRoleDraft((d) => {
        const next = { ...d }
        delete next[userId]
        return next
      })
      return
    }
    setPendingRemoves((prev) => new Set(prev).add(userId))
    setRoleDraft((d) => {
      const next = { ...d }
      delete next[userId]
      return next
    })
  }

  const onSave = async () => {
    if (groupId == null || !isDirty) return
    setSaving(true)
    try {
      for (const userId of pendingRemoves) {
        await jsonFetch(`/api/access/groups/${groupId}/members/${userId}`, { method: 'DELETE' })
      }
      for (const m of serverMembers) {
        if (pendingRemoves.has(m.userId)) continue
        const r = roleDraft[m.userId] ?? m.role
        if (r !== m.role) {
          await jsonFetch(`/api/access/groups/${groupId}/members`, {
            method: 'PUT',
            body: JSON.stringify({ userId: m.userId, role: r }),
          })
        }
      }
      for (const pa of pendingAdds) {
        const r = roleDraft[pa.userId] ?? pa.role
        await jsonFetch(`/api/access/groups/${groupId}/members`, {
          method: 'PUT',
          body: JSON.stringify({ userId: pa.userId, role: r }),
        })
      }
      message.success('Saved')
      await loadMembers(groupId)
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const onDiscard = () => {
    resetDrafts()
    message.info('Discarded local changes')
  }

  const onSaveGroupProfile = async () => {
    if (groupId == null || !settingsDirty) return
    setSettingsSaving(true)
    try {
      await jsonFetch<GroupSummary>(`/api/access/groups/${groupId}/profile`, {
        method: 'PUT',
        body: JSON.stringify({
          name: settingsName.trim(),
          description: settingsDescription.trim() || null,
        }),
      })
      message.success('Group profile saved')
      await loadGroups()
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSettingsSaving(false)
    }
  }

  const rowKey = (r: DisplayRow) => (r.membershipId > 0 ? String(r.membershipId) : `new-${r.userId}`)

  const applyBulkRole = (role: string) => {
    const keys = new Set(selectedRowKeys.map(String))
    const selected = displayRows.filter((r) => keys.has(rowKey(r)))
    if (selected.length === 0) return
    setPendingAdds((prev) =>
      prev.map((p) => {
        if (!selected.some((r) => r.userId === p.userId && r.isPendingAdd)) return p
        return { ...p, role }
      })
    )
    setRoleDraft((d) => {
      const next = { ...d }
      for (const r of selected) {
        if (r.isPendingAdd) {
          next[r.userId] = role
          continue
        }
        const server = serverMembers.find((m) => m.userId === r.userId)
        if (server && role === server.role) delete next[r.userId]
        else next[r.userId] = role
      }
      return next
    })
    message.success(`Role draft updated for ${selected.length} member(s)`)
  }

  const bulkRemoveSelected = () => {
    const keys = new Set(selectedRowKeys.map(String))
    const selected = displayRows.filter((r) => keys.has(rowKey(r)))
    if (selected.length === 0) return
    const removeAdds = selected.filter((r) => r.isPendingAdd).map((r) => r.userId)
    const removeServer = selected.filter((r) => !r.isPendingAdd).map((r) => r.userId)
    setPendingAdds((prev) => prev.filter((p) => !removeAdds.includes(p.userId)))
    setPendingRemoves((prev) => {
      const n = new Set(prev)
      for (const id of removeServer) n.add(id)
      return n
    })
    setRoleDraft((d) => {
      const next = { ...d }
      for (const r of selected) delete next[r.userId]
      return next
    })
    setSelectedRowKeys([])
    message.success(`Removed ${selected.length} member(s) from the draft table`)
  }

  const rowSelection: TableRowSelection<DisplayRow> = {
    selectedRowKeys,
    onChange: (keys) => setSelectedRowKeys(keys),
    preserveSelectedRowKeys: true,
  }

  const candidateRowSelection: TableRowSelection<UserSummary> = {
    selectedRowKeys: selectedCandidateKeys,
    onChange: (keys) => setSelectedCandidateKeys(keys),
    preserveSelectedRowKeys: true,
  }

  const addSelectedCandidatesToDraft = () => {
    if (groupId == null || selectedCandidateKeys.length === 0) return
    const ids = selectedCandidateKeys.map((k) => Number(k))
    const onTable = new Set<number>()
    for (const m of serverMembers) {
      if (!pendingRemoves.has(m.userId)) onTable.add(m.userId)
    }
    for (const p of pendingAdds) onTable.add(p.userId)
    const additions = ids.filter((uid) => !onTable.has(uid))
    if (additions.length === 0) {
      message.info('No new users to add (already in group or draft).')
      return
    }
    setPendingAdds((prev) => [...prev, ...additions.map((userId) => ({ userId, role: defaultAddRole }))])
    setSelectedCandidateKeys([])
    message.success(`Added ${additions.length} user(s) to the draft table.`)
  }

  const candidateColumns: ColumnsType<UserSummary> = [
    {
      title: 'User ID',
      key: 'id',
      width: 88,
      render: (_, u) => (
        <Text code style={{ fontSize: 12 }}>
          {u.id}
        </Text>
      ),
    },
    {
      title: 'Internal user ID',
      key: 'internal',
      width: 120,
      render: (_, u) => (
        <Text code style={{ fontSize: 12 }}>
          {u.internalUserId ?? u.username}
        </Text>
      ),
    },
    {
      title: 'Display name',
      dataIndex: 'displayName',
      key: 'displayName',
      ellipsis: true,
    },
  ]

  const columns: ColumnsType<DisplayRow> = [
    {
      title: 'User ID',
      key: 'userId',
      width: 96,
      render: (_, r) => (
        <Text code style={{ fontSize: 13 }}>
          {r.userId}
        </Text>
      ),
    },
    {
      title: 'Internal user ID',
      key: 'internal',
      width: 140,
      render: (_, r) => (
        <Text code style={{ fontSize: 13 }}>
          {r.internalUserId ?? r.username}
        </Text>
      ),
    },
    {
      title: 'Display name',
      key: 'u',
      width: 220,
      render: (_, r) => {
        const pa = isRowPlatformAdmin(r)
        return (
          <Space direction="vertical" size={4}>
            <Space wrap size={6} align="center">
              <span style={{ fontWeight: 500 }}>{r.displayName}</span>
              {pa ? <Tag color="geekblue">Platform admin</Tag> : null}
            </Space>
            {pa ? (
              <Text type="warning" style={{ fontSize: 11, lineHeight: 1.35 }}>
                Group role does not limit platform-wide admin access.
              </Text>
            ) : null}
          </Space>
        )
      },
    },
    {
      title: 'Email (notifications)',
      key: 'email',
      width: 200,
      ellipsis: true,
      render: (_, r) => {
        const u = users.find((x) => x.id === r.userId)
        const e = u?.email?.trim()
        return e ? (
          <Text ellipsis={{ tooltip: e }} style={{ fontSize: 12 }}>
            {e}
          </Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {EM_DASH}
          </Text>
        )
      },
    },
    {
      title: 'Identity (IdP)',
      key: 'identity',
      render: (_, r) => {
        const u = users.find((x) => x.id === r.userId)
        return <UserIdentityCell u={u} />
      },
    },
    {
      title: 'Role in group',
      dataIndex: 'role',
      key: 'role',
      width: 260,
      render: (_role: string, r) => {
        const effective = roleDraft[r.userId] ?? r.role
        const serverM = !r.isPendingAdd ? serverMembers.find((m) => m.userId === r.userId) : undefined
        const pa = isRowPlatformAdmin(r)
        const sel = (
          <Select
            style={{ width: 240 }}
            value={effective}
            options={selectOptionsForMemberRole(serverM?.role, effective, r.isPendingAdd)}
            onChange={(v) => setRoleForUser(r.userId, v, r.isPendingAdd)}
          />
        )
        return pa ? (
          <Tooltip title="Platform admins keep full platform rights; this role is for group membership scope and audit only.">
            {sel}
          </Tooltip>
        ) : (
          sel
        )
      },
    },
    {
      title: '',
      key: 'act',
      width: 120,
      render: (_, r) => (
        <Button type="link" danger onClick={() => onRemove(r.userId, r.isPendingAdd)}>
          Remove
        </Button>
      ),
    },
  ]

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={4} style={{ color: '#fff', marginBottom: 8 }}>
          Business group management
        </Title>
        <Text type="secondary">
          Choose a group, then open <Text strong>Group profile</Text> (platform admins) or{' '}
          <Text strong>Members &amp; roles</Text> (group owners / operators). This list only{' '}
          <Text strong>elevated</Text> roles (Owner / Analyst); everyone has default view access without a row. Member
          edits stay draft until <Text strong>Save</Text>. Accounts live under <Text strong>Platform administration</Text>.
        </Text>
      </div>

      <Space direction="vertical" size={6} style={{ width: '100%' }}>
        <Space align="center" size={12} style={{ width: '100%' }}>
          <Text
            style={{
              whiteSpace: 'nowrap',
              fontSize: 16,
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: 'rgba(255,255,255,0.95)',
            }}
          >
            SELECT BUSINESS GROUP
          </Text>
          <Select
            size="large"
            style={{
              minWidth: 420,
              width: '100%',
              flex: 1,
              fontSize: 15,
              fontWeight: 600,
            }}
            placeholder="Search by name, code, owner, creator…"
            value={groupId ?? undefined}
            onChange={(v) => setGroupId(v)}
            showSearch
            optionFilterProp="label"
            listHeight={360}
            popupMatchSelectWidth
            options={groups.map((g) => ({
              value: g.id,
              label: [
                `${g.name} (${g.code})`,
                g.ownerDisplayName ? `Owner: ${g.ownerDisplayName}` : null,
                g.createdByDisplayName ? `Created by: ${g.createdByDisplayName}` : null,
              ]
                .filter(Boolean)
                .join(' · '),
            }))}
            optionRender={(ori) => {
              const id = Number(ori.value)
              const g = groups.find((x) => x.id === id)
              if (!g) return <span>{String(ori.label ?? '')}</span>
              return (
                <div style={{ padding: '10px 6px', lineHeight: 1.35 }}>
                  <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: '0.01em' }}>{g.name}</div>
                  <div style={{ marginTop: 6, fontSize: 13, fontWeight: 500, opacity: 0.92 }}>
                    <Text code style={{ fontSize: 13 }}>
                      {g.code}
                    </Text>
                    {g.ownerDisplayName ? (
                      <span style={{ marginLeft: 10 }}>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Owner
                        </Text>{' '}
                        <Text strong style={{ fontSize: 13 }}>
                          {g.ownerDisplayName}
                        </Text>
                      </span>
                    ) : null}
                    {g.createdByDisplayName ? (
                      <span style={{ marginLeft: 10 }}>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Created by
                        </Text>{' '}
                        <Text style={{ fontSize: 13 }}>{g.createdByDisplayName}</Text>
                      </span>
                    ) : null}
                  </div>
                </div>
              )
            }}
            filterOption={(input, option) => {
              const q = input.trim().toLowerCase()
              if (!q) return true
              const label = String(option?.label ?? '').toLowerCase()
              return q.split(/\s+/).every((t) => label.includes(t))
            }}
          />
        </Space>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {selectedGroup ? (
            <>
              Selected: <Text strong>{selectedGroup.name}</Text>{' '}
              <Text code style={{ fontSize: 12 }}>
                {selectedGroup.code}
              </Text>
              {selectedGroup.ownerDisplayName ? <> · Owner: {selectedGroup.ownerDisplayName}</> : null}
            </>
          ) : groups.length > 0 ? (
            <>Available: {groups.length} group(s)</>
          ) : (
            <>No groups available</>
          )}
        </Text>
      </Space>

      <Tabs
        size="large"
        tabBarGutter={28}
        tabBarStyle={{ marginBottom: 4 }}
        activeKey={accessTab}
        onChange={(k) => setAccessTab(k as 'settings' | 'members')}
        items={[
          {
            key: 'settings',
            label: (
              <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.02em' }}>Group profile</span>
            ),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Alert
                  type="info"
                  showIcon
                  message="Group profile (display only)"
                  description="Edit display name and description here. Designated owner and creating or removing business groups are handled in a separate platform-admin area (not this page). Group operators use Members & roles for membership."
                />
                <Card styles={{ title: { color: 'rgba(255,255,255,0.85)' } }} title="Group details">
                  <Space direction="vertical" size="middle" style={{ maxWidth: 560, width: '100%' }}>
                    <div>
                      <Text type="secondary">Code (read-only)</Text>
                      <div>
                        <Text code>{selectedGroup?.code ?? EM_DASH}</Text>
                      </div>
                    </div>
                    <div>
                      <Text type="secondary" style={{ display: 'block', marginBottom: 6 }}>
                        Display name
                      </Text>
                      <Input
                        value={settingsName}
                        onChange={(e) => setSettingsName(e.target.value)}
                        disabled={groupId == null}
                        placeholder="Group name"
                      />
                    </div>
                    <div>
                      <Text type="secondary" style={{ display: 'block', marginBottom: 6 }}>
                        Description
                      </Text>
                      <Input.TextArea
                        value={settingsDescription}
                        onChange={(e) => setSettingsDescription(e.target.value)}
                        rows={4}
                        disabled={groupId == null}
                        placeholder="Optional"
                      />
                    </div>
                    <div>
                      <Text type="secondary">Designated owner (read-only)</Text>
                      <div>
                        <Text>{selectedGroup?.ownerDisplayName ?? EM_DASH}</Text>
                        {selectedGroup?.ownerUserId != null ? (
                          <Text type="secondary" style={{ marginLeft: 8 }} code>
                            user #{selectedGroup.ownerUserId}
                          </Text>
                        ) : null}
                      </div>
                      <Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
                        Changed only via platform admin business-group management (separate from this tab).
                      </Text>
                    </div>
                    {selectedGroup?.createdByDisplayName ? (
                      <Text type="secondary">Recorded creator: {selectedGroup.createdByDisplayName}</Text>
                    ) : null}
                    <Button
                      type="primary"
                      disabled={groupId == null || !settingsDirty}
                      loading={settingsSaving}
                      onClick={() => void onSaveGroupProfile()}
                    >
                      Save group profile
                    </Button>
                  </Space>
                </Card>
              </Space>
            ),
          },
          {
            key: 'members',
            label: (
              <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.02em' }}>Members & roles</span>
            ),
            children: (
              <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <Alert
                  type="info"
                  showIcon
                  message="Elevated membership only"
                  description="List people who need Owner or Analyst in this business group. Default view access does not use a row here. Platform admins always keep global rights."
                />
        <Space style={{ marginBottom: 12 }} wrap>
          <Button type="primary" disabled={!isDirty || groupId == null} loading={saving} onClick={() => void onSave()}>
            Save
          </Button>
          <Button disabled={!isDirty || saving} onClick={onDiscard}>
            Discard
          </Button>
          {isDirty ? <Text type="warning">Unsaved changes</Text> : null}
        </Space>
        {isDirty ? (
          <Card
            size="small"
            title="Changes that will be applied on Save"
            styles={{ title: { color: 'rgba(255,255,255,0.85)' } }}
            style={{ marginBottom: 16 }}
          >
            <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
              Server order: remove members → update roles for existing members → add new members.
            </Text>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              {changePreview.removes.length > 0 ? (
                <div>
                  <Text strong>Remove from group ({changePreview.removes.length})</Text>
                  <List
                    size="small"
                    split={false}
                    dataSource={changePreview.removes}
                    renderItem={(item) => (
                      <List.Item style={{ padding: '4px 0', border: 'none' }}>
                        <Text>{item.label}</Text>
                      </List.Item>
                    )}
                  />
                </div>
              ) : null}
              {changePreview.roleChanges.length > 0 ? (
                <div>
                  <Text strong>Role changes ({changePreview.roleChanges.length})</Text>
                  <List
                    size="small"
                    split={false}
                    dataSource={changePreview.roleChanges}
                    renderItem={(item) => (
                      <List.Item style={{ padding: '4px 0', border: 'none' }}>
                        <Text>
                          {item.label}: {roleLabel(item.fromRole)} → {roleLabel(item.toRole)}
                        </Text>
                      </List.Item>
                    )}
                  />
                </div>
              ) : null}
              {changePreview.adds.length > 0 ? (
                <div>
                  <Text strong>Add to group ({changePreview.adds.length})</Text>
                  <List
                    size="small"
                    split={false}
                    dataSource={changePreview.adds}
                    renderItem={(item) => (
                      <List.Item style={{ padding: '4px 0', border: 'none' }}>
                        <Text>
                          {item.label} — <Text type="secondary">{roleLabel(item.role)}</Text>
                        </Text>
                      </List.Item>
                    )}
                  />
                </div>
              ) : null}
            </Space>
          </Card>
        ) : null}
        <Space direction="vertical" size="small" style={{ width: '100%', marginBottom: 12 }}>
          <Space wrap align="center">
            <Input
              allowClear
              placeholder="Filter: internal user ID, display name, or numeric user ID (space = all terms must match)"
              value={memberFilterQuery}
              onChange={(e) => setMemberFilterQuery(e.target.value)}
              style={{ minWidth: 280, maxWidth: 520, flex: 1 }}
            />
            <Text type="secondary">
              {filteredDisplayRows.length} of {displayRows.length} shown
            </Text>
          </Space>
          <Space wrap align="center">
            <Text type="secondary">Bulk for selected rows:</Text>
            <Select
              key={bulkRoleKey}
              placeholder="Set role…"
              style={{ width: 220 }}
              options={ELEVATED_GROUP_ROLES.map((x) => ({ value: x.value, label: x.label }))}
              disabled={selectedRowKeys.length === 0 || groupId == null}
              onSelect={(role: string) => {
                applyBulkRole(role)
                setBulkRoleKey((k) => k + 1)
              }}
            />
            <Button
              danger
              disabled={selectedRowKeys.length === 0 || groupId == null}
              onClick={bulkRemoveSelected}
            >
              Remove selected (draft)
            </Button>
            <Button type="link" disabled={selectedRowKeys.length === 0} onClick={() => setSelectedRowKeys([])}>
              Clear selection
            </Button>
          </Space>
        </Space>
        <Table<DisplayRow>
          rowKey={rowKey}
          loading={loading}
          columns={columns}
          dataSource={filteredDisplayRows}
          rowSelection={rowSelection}
          pagination={false}
          scroll={{ x: 1480 }}
        />
        <Card
          size="small"
          title="Add members — search & batch"
          styles={{ title: { color: 'rgba(255,255,255,0.85)' } }}
          style={{ marginTop: 16 }}
        >
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Text type="secondary">
              Search users who are not in this group yet, tick one or more rows, choose an elevated role (Owner or
              Analyst), then add them as draft members. Default view does not require a membership row. Adjust roles in
              the table above before Save.
            </Text>
            <Alert
              type="info"
              showIcon
              message="Platform admins are not in this list"
              description="Users with platform admin are outside group membership controls here—they have global access and are not added through this batch picker."
            />
            <Space wrap align="center">
              <Input
                allowClear
                placeholder="Search: internal ID, display name, or user ID (space = all terms)"
                value={candidateSearchQuery}
                onChange={(e) => setCandidateSearchQuery(e.target.value)}
                style={{ minWidth: 260, maxWidth: 480 }}
              />
              <Text type="secondary">
                {filteredCandidates.length} match · {availableCandidates.length} available
              </Text>
              <Text type="secondary">Default role:</Text>
              <Select
                value={defaultAddRole}
                onChange={setDefaultAddRole}
                options={ELEVATED_GROUP_ROLES.map((x) => ({ value: x.value, label: x.label }))}
                style={{ width: 220 }}
                disabled={groupId == null}
              />
              <Button
                type="primary"
                disabled={groupId == null || selectedCandidateKeys.length === 0}
                onClick={addSelectedCandidatesToDraft}
              >
                Add selected to group (draft)
              </Button>
              <Button type="link" disabled={selectedCandidateKeys.length === 0} onClick={() => setSelectedCandidateKeys([])}>
                Clear selection
              </Button>
            </Space>
            <Table<UserSummary>
              size="small"
              rowKey={(u) => String(u.id)}
              columns={candidateColumns}
              dataSource={filteredCandidates}
              rowSelection={candidateRowSelection}
              pagination={false}
              scroll={{ y: 280, x: 520 }}
              locale={{ emptyText: groupId == null ? 'Select a group' : 'No users left to add (or refine search)' }}
            />
          </Space>
        </Card>
              </Space>
            ),
          },
        ]}
      />
    </Space>
  )
}
