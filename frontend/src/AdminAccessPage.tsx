import { useCallback, useEffect, useMemo, useState, type Key } from 'react'
import {
  Button,
  Card,
  Collapse,
  Input,
  List,
  Select,
  Space,
  Table,
  Tabs,
  Typography,
  message,
} from 'antd'
import GroupRegistryTab, { type BusinessDomainRow, type BusinessSubModuleRow } from './GroupRegistryTab'
import { formatUtcLabel } from './formatUtc'
import type { ColumnsType } from 'antd/es/table'
import type { TableRowSelection } from 'antd/es/table/interface'

const { Text, Title } = Typography

type RegistrySubModuleFlatRow = BusinessSubModuleRow & { domainCode: string; domainName: string }

/** Domain row in preview; always carries parent BG for global vs scoped views. */
type RegistryDomainPreview = BusinessDomainRow & {
  businessGroupId: number
  businessGroupCode: string
  businessGroupName: string
}

type RegistryPreviewRow = {
  key: string
  domain: RegistryDomainPreview
  /** Shown when the row is expanded (depends on search). */
  visibleSubs: RegistrySubModuleFlatRow[]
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

/** IM membership API only assigns Analyst; designated owner is set under Platform → Business Groups. */
const MEMBER_TAB_ASSIGNABLE_ROLE = 'BUSINESS_GROUP_ANALYST' as const
const MEMBER_TAB_ROLE_OPTIONS_ANALYST = [
  { value: MEMBER_TAB_ASSIGNABLE_ROLE, label: 'Business Group Analyst' },
]

function roleLabel(role: string) {
  const fromElevated = ELEVATED_GROUP_ROLES.find((r) => r.value === role)?.label
  if (fromElevated) return fromElevated
  if (role === 'VIEWER') return 'Viewer (legacy)'
  return role
}

function selectOptionsForMemberRole(serverRole: string | undefined, effectiveRole: string, isPendingAdd: boolean) {
  if (isPendingAdd) return MEMBER_TAB_ROLE_OPTIONS_ANALYST
  const legacy = serverRole === 'VIEWER' || effectiveRole === 'VIEWER'
  if (legacy) {
    return [
      {
        value: 'VIEWER',
        label: 'Viewer (legacy) — upgrade to Analyst or Remove',
      },
      ...MEMBER_TAB_ROLE_OPTIONS_ANALYST,
    ]
  }
  return MEMBER_TAB_ROLE_OPTIONS_ANALYST
}

const EM_DASH = '—'

/** User-facing map of discoverable flows on this page (query + actions). */
const BG_MANAGEMENT_FLOWS: { title: string; detail: string }[] = [
  {
    title: 'Query / filter business groups',
    detail:
      'Left: search by code, name, owner, or group id. Click a row to scope the registry preview to one BG; use Clear selection to show all groups again.',
  },
  {
    title: 'Query domains & sub-modules (registry preview)',
    detail:
      'Right: filter by domain code, business keyword, or owner. Expand domain rows to see sub-modules. Use Expand all / Collapse all when not in search mode.',
  },
  {
    title: 'Edit group profile',
    detail:
      'Select a business group (dropdown below), open Group Profile: view or change display name and description, then save.',
  },
  {
    title: 'Manage members & roles',
    detail:
      'Members & Roles: filter the table, bulk assign Business Group Analyst, search and add members in batch, then Save. Designated owner is set under Platform → Business Groups.',
  },
  {
    title: 'Maintain domains & sub-modules (stable codes)',
    detail:
      'Domains & sub-modules tab: choose a group, filter domains and sub-modules, add or edit codes and names. Proposer is resolved on the server when an actor is available.',
  },
]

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

/** Short label for change-preview lists (display name + login). */
function previewUserShortLine(
  userId: number,
  u: UserSummary | undefined,
  fallback?: { displayName: string; username: string }
): string {
  const display = u?.displayName ?? fallback?.displayName ?? `User #${userId}`
  const login = u?.username ?? fallback?.username ?? ''
  return login ? `${display} (${login})` : display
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
  const [accessTab, setAccessTab] = useState<'settings' | 'members' | 'registry'>('members')
  const [settingsName, setSettingsName] = useState('')
  const [settingsDescription, setSettingsDescription] = useState('')
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [groupListQuery, setGroupListQuery] = useState('')
  const [registryDomainRows, setRegistryDomainRows] = useState<RegistryDomainPreview[]>([])
  const [registrySubRows, setRegistrySubRows] = useState<RegistrySubModuleFlatRow[]>([])
  const [registryLoading, setRegistryLoading] = useState(false)
  const [registryFilterDomain, setRegistryFilterDomain] = useState('')
  const [registryFilterBusiness, setRegistryFilterBusiness] = useState('')
  const [registryFilterOwner, setRegistryFilterOwner] = useState('')
  /** When search is empty, user-controlled expand/collapse. */
  const [manualRegistryExpandedKeys, setManualRegistryExpandedKeys] = useState<string[]>([])

  const selectedGroup = useMemo(() => groups.find((g) => g.id === groupId) ?? null, [groups, groupId])

  const filteredGroupsForPicker = useMemo(() => {
    const raw = groupListQuery.trim().toLowerCase()
    if (!raw) return groups
    const tokens = raw.split(/\s+/).filter(Boolean)
    return groups.filter((g) => {
      const code = g.code.toLowerCase()
      const name = g.name.toLowerCase()
      const owner = (g.ownerDisplayName ?? '').toLowerCase()
      const idStr = String(g.id)
      return tokens.every((t) => code.includes(t) || name.includes(t) || owner.includes(t) || idStr.includes(t))
    })
  }, [groups, groupListQuery])

  useEffect(() => {
    setRegistryFilterDomain('')
    setRegistryFilterBusiness('')
    setRegistryFilterOwner('')
    setManualRegistryExpandedKeys([])
    if (groups.length === 0) {
      setRegistryDomainRows([])
      setRegistrySubRows([])
      setRegistryLoading(false)
      return
    }
    let cancelled = false
    setRegistryLoading(true)
    void (async () => {
      const fail = (e: unknown) => {
        if (!cancelled) {
          message.error(e instanceof Error ? e.message : 'Load registry preview failed')
          setRegistryDomainRows([])
          setRegistrySubRows([])
        }
      }
      try {
        if (groupId == null) {
          const domainRows: RegistryDomainPreview[] = []
          const allSubs: RegistrySubModuleFlatRow[] = []
          for (const g of groups) {
            if (cancelled) return
            const doms = await jsonFetch<BusinessDomainRow[]>(`/api/access/groups/${g.id}/domains`)
            for (const d of doms) {
              domainRows.push({
                ...d,
                businessGroupId: g.id,
                businessGroupCode: g.code,
                businessGroupName: g.name,
              })
            }
            await Promise.all(
              doms.map(async (d) => {
                const subs = await jsonFetch<BusinessSubModuleRow[]>(
                  `/api/access/groups/${g.id}/domains/${d.id}/sub-modules`,
                )
                for (const s of subs) {
                  allSubs.push({ ...s, domainCode: d.code, domainName: d.name })
                }
              }),
            )
          }
          if (cancelled) return
          setRegistryDomainRows(domainRows)
          setRegistrySubRows(allSubs)
        } else {
          const g = groups.find((x) => x.id === groupId)
          if (!g) {
            setRegistryDomainRows([])
            setRegistrySubRows([])
            return
          }
          const doms = await jsonFetch<BusinessDomainRow[]>(`/api/access/groups/${groupId}/domains`)
          if (cancelled) return
          const domainRows: RegistryDomainPreview[] = doms.map((d) => ({
            ...d,
            businessGroupId: g.id,
            businessGroupCode: g.code,
            businessGroupName: g.name,
          }))
          setRegistryDomainRows(domainRows)
          const pairs = await Promise.all(
            doms.map(async (d) => {
              const subs = await jsonFetch<BusinessSubModuleRow[]>(
                `/api/access/groups/${groupId}/domains/${d.id}/sub-modules`,
              )
              return subs.map((s) => ({ ...s, domainCode: d.code, domainName: d.name }))
            }),
          )
          if (cancelled) return
          setRegistrySubRows(pairs.flat())
        }
      } catch (e) {
        fail(e)
      } finally {
        if (!cancelled) setRegistryLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [groupId, groups])

  const subsByDomainId = useMemo(() => {
    const m = new Map<number, RegistrySubModuleFlatRow[]>()
    for (const s of registrySubRows) {
      const list = m.get(s.domainId) ?? []
      list.push(s)
      m.set(s.domainId, list)
    }
    return m
  }, [registrySubRows])

  function parseFilterTokens(s: string): string[] {
    return s.trim().toLowerCase().split(/\s+/).filter(Boolean)
  }

  function hayMatchesTokens(hay: string, tokens: string[]) {
    if (tokens.length === 0) return true
    const h = hay.toLowerCase()
    return tokens.every((t) => h.includes(t))
  }

  const registryPreviewRows = useMemo((): RegistryPreviewRow[] => {
    const domainTok = parseFilterTokens(registryFilterDomain)
    const businessTok = parseFilterTokens(registryFilterBusiness)
    const ownerTok = parseFilterTokens(registryFilterOwner)

    const rows: RegistryPreviewRow[] = []

    for (const d of registryDomainRows) {
      const g = groups.find((x) => x.id === d.businessGroupId)
      const allSubs = subsByDomainId.get(d.id) ?? []

      const businessHay = [d.businessGroupName, d.businessGroupCode, String(d.businessGroupId)].join(' ')
      const ownerHay = [g?.ownerDisplayName ?? '', g?.ownerUserId != null ? String(g.ownerUserId) : ''].join(' ')

      const businessPass = hayMatchesTokens(businessHay, businessTok)
      const ownerPass = hayMatchesTokens(ownerHay, ownerTok)
      if (!businessPass || !ownerPass) continue

      const domainRowHay = [d.code, d.name, d.description ?? '', String(d.id)].join(' ')
      const subHay = (s: RegistrySubModuleFlatRow) =>
        [s.code, s.name, s.description ?? '', String(s.id), s.domainName ?? ''].join(' ')

      if (domainTok.length === 0) {
        rows.push({ key: `domain-${d.id}`, domain: d, visibleSubs: allSubs })
        continue
      }

      const domainRowMatches = hayMatchesTokens(domainRowHay, domainTok)
      const matchingSubs = allSubs.filter((s) => hayMatchesTokens(subHay(s), domainTok))

      if (domainRowMatches) {
        rows.push({ key: `domain-${d.id}`, domain: d, visibleSubs: allSubs })
      } else if (matchingSubs.length > 0) {
        rows.push({ key: `domain-${d.id}`, domain: d, visibleSubs: matchingSubs })
      }
    }

    return rows
  }, [
    registryDomainRows,
    registryFilterDomain,
    registryFilterBusiness,
    registryFilterOwner,
    subsByDomainId,
    groups,
  ])

  const registrySearchActive =
    registryFilterDomain.trim().length > 0 ||
    registryFilterBusiness.trim().length > 0 ||
    registryFilterOwner.trim().length > 0

  const registryExpandedRowKeys = useMemo(() => {
    if (registrySearchActive) {
      return registryPreviewRows.filter((r) => r.visibleSubs.length > 0).map((r) => r.key)
    }
    return manualRegistryExpandedKeys
  }, [registrySearchActive, registryPreviewRows, manualRegistryExpandedKeys])

  const registryExpandableKeys = useMemo(
    () => registryPreviewRows.filter((r) => r.visibleSubs.length > 0).map((r) => r.key),
    [registryPreviewRows],
  )

  const registryAllExpandedManual = useMemo(() => {
    if (registryExpandableKeys.length === 0) return true
    const expanded = new Set(manualRegistryExpandedKeys)
    return registryExpandableKeys.every((k) => expanded.has(k))
  }, [registryExpandableKeys, manualRegistryExpandedKeys])

  const expandAllRegistryRows = useCallback(() => {
    setManualRegistryExpandedKeys(registryExpandableKeys)
  }, [registryExpandableKeys])

  const collapseAllRegistryRows = useCallback(() => {
    setManualRegistryExpandedKeys([])
  }, [])

  const registryFoldDisabled =
    registryLoading || groups.length === 0 || registryExpandableKeys.length === 0

  const resetDrafts = useCallback(() => {
    setRoleDraft({})
    setPendingAdds([])
    setPendingRemoves(new Set())
    setBulkRoleKey((k) => k + 1)
    setSelectedRowKeys([])
    setMemberFilterQuery('')
    setCandidateSearchQuery('')
    setSelectedCandidateKeys([])
  }, [])

  const loadGroups = useCallback(async () => {
    const data = await jsonFetch<GroupSummary[]>('/api/access/groups')
    setGroups(data)
    setGroupId((prev) => {
      if (prev != null && data.some((g) => g.id === prev)) return prev
      return null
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
    if (!g) {
      setSettingsName('')
      setSettingsDescription('')
      return
    }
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
          label: previewUserShortLine(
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
          label: previewUserShortLine(m.userId, u, {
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
          label: previewUserShortLine(pa.userId, u),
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
    if (role !== MEMBER_TAB_ASSIGNABLE_ROLE) return
    const keys = new Set(selectedRowKeys.map(String))
    const selected = displayRows.filter((r) => keys.has(rowKey(r)))
    const eligible = selected.filter((r) => {
      if (r.isPendingAdd) return true
      const sm = serverMembers.find((m) => m.userId === r.userId)
      return sm?.role !== 'BUSINESS_GROUP_OWNER'
    })
    if (eligible.length === 0) {
      message.info('Designated owner rows are not changed here — use Platform → Business Groups.')
      return
    }
    setPendingAdds((prev) =>
      prev.map((p) => {
        if (!eligible.some((r) => r.userId === p.userId && r.isPendingAdd)) return p
        return { ...p, role }
      })
    )
    setRoleDraft((d) => {
      const next = { ...d }
      for (const r of eligible) {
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
    message.success(`Role draft updated for ${eligible.length} member(s)`)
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
    setPendingAdds((prev) => [
      ...prev,
      ...additions.map((userId) => ({ userId, role: MEMBER_TAB_ASSIGNABLE_ROLE })),
    ])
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
      render: (_, r) => <span style={{ fontWeight: 500 }}>{r.displayName}</span>,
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
        const isOwnerMembership =
          !r.isPendingAdd &&
          (serverM?.role === 'BUSINESS_GROUP_OWNER' || effective === 'BUSINESS_GROUP_OWNER')
        if (isOwnerMembership) {
          return (
            <Space direction="vertical" size={2} style={{ maxWidth: 280 }}>
              <Text>{roleLabel('BUSINESS_GROUP_OWNER')}</Text>
              <Text type="secondary" style={{ fontSize: 11, lineHeight: 1.45 }}>
                Designated owner is assigned under Platform → Business Groups (not here).
              </Text>
            </Space>
          )
        }
        return (
          <Select
            style={{ width: 240 }}
            value={effective}
            options={selectOptionsForMemberRole(serverM?.role, effective, r.isPendingAdd)}
            onChange={(v) => setRoleForUser(r.userId, v, r.isPendingAdd)}
          />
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

  const groupPickColumns: ColumnsType<GroupSummary> = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      width: '30%',
      sorter: (a, b) => a.code.localeCompare(b.code),
      render: (c: string) => <Text code>{c}</Text>,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      width: '30%',
      ellipsis: true,
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    {
      title: 'Owner',
      key: 'owner',
      width: '40%',
      ellipsis: true,
      sorter: (a, b) => (a.ownerDisplayName ?? '').localeCompare(b.ownerDisplayName ?? ''),
      render: (_, g) =>
        g.ownerDisplayName ? (
          <span>
            {g.ownerDisplayName}
            {g.ownerUserId != null ? (
              <Text type="secondary" style={{ marginLeft: 8 }} code>
                #{g.ownerUserId}
              </Text>
            ) : null}
          </span>
        ) : (
          <Text type="secondary">{EM_DASH}</Text>
        ),
    },
  ]

  const registryPreviewParentColumns: ColumnsType<RegistryPreviewRow> = useMemo(
    () => [
      {
        title: 'Business group',
        key: 'bg',
        width: '18%',
        ellipsis: true,
        render: (_, r) => (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.domain.businessGroupName}
          </Text>
        ),
      },
      {
        title: 'Group owner',
        key: 'bgOwner',
        width: '18%',
        ellipsis: true,
        sorter: (a, b) => {
          const ga = groups.find((x) => x.id === a.domain.businessGroupId)
          const gb = groups.find((x) => x.id === b.domain.businessGroupId)
          return (ga?.ownerDisplayName ?? '').localeCompare(gb?.ownerDisplayName ?? '')
        },
        render: (_, r) => {
          const g = groups.find((x) => x.id === r.domain.businessGroupId)
          return g?.ownerDisplayName ? (
            <span style={{ fontSize: 12 }}>
              {g.ownerDisplayName}
              {g.ownerUserId != null ? (
                <Text type="secondary" style={{ marginLeft: 8 }} code>
                  #{g.ownerUserId}
                </Text>
              ) : null}
            </span>
          ) : (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {EM_DASH}
            </Text>
          )
        },
      },
      {
        title: 'Domain',
        key: 'domain',
        ellipsis: true,
        render: (_, r) => r.domain.name,
      },
      {
        title: 'Domain description',
        key: 'description',
        ellipsis: true,
        render: (_, r) => (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.domain.description?.trim() ? r.domain.description : EM_DASH}
          </Text>
        ),
      },
    ],
    [groups],
  )

  const registrySubModuleNestedColumns: ColumnsType<RegistrySubModuleFlatRow> = [
    {
      title: 'Module',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
    },
    {
      title: 'Module description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (d: string | null | undefined) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {d?.trim() ? d : EM_DASH}
        </Text>
      ),
    },
  ]

  const registryPreviewSubCount = useMemo(() => {
    if (!registrySearchActive) return registrySubRows.length
    return registryPreviewRows.reduce((n, r) => n + r.visibleSubs.length, 0)
  }, [registrySearchActive, registryPreviewRows, registrySubRows.length])

  const onRegistryExpandedRowsChange = useCallback(
    (keys: readonly Key[]) => {
      if (registrySearchActive) return
      setManualRegistryExpandedKeys(keys.map((k) => String(k)))
    },
    [registrySearchActive],
  )

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={4} style={{ color: '#fff', marginBottom: 8 }}>
          Information Management
        </Title>
        <Text type="secondary">
          The registry preview defaults to <Text strong>all</Text> business groups. Click a group on the left to narrow
          the preview (click again or Clear to go back). Expand a domain to see sub-modules. Edit stable codes in{' '}
          <Text strong>Domains &amp; sub-modules</Text>. Member changes apply when you click <Text strong>Save</Text>.
        </Text>
        <Collapse
          ghost
          bordered={false}
          style={{ marginTop: 12, background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
          items={[
            {
              key: 'bg-flows',
              label: (
                <Text strong style={{ color: 'rgba(255,255,255,0.92)' }}>
                  Business flows on this page
                </Text>
              ),
              children: (
                <List
                  size="small"
                  split={false}
                  dataSource={BG_MANAGEMENT_FLOWS}
                  renderItem={(item) => (
                    <List.Item style={{ padding: '6px 0', border: 'none' }}>
                      <List.Item.Meta
                        title={<Text style={{ color: 'rgba(255,255,255,0.95)' }}>{item.title}</Text>}
                        description={
                          <Text type="secondary" style={{ fontSize: 12, maxWidth: 720 }}>
                            {item.detail}
                          </Text>
                        }
                      />
                    </List.Item>
                  )}
                />
              ),
            },
          ]}
        />
      </div>

      <div className="interaction-panel" role="region" aria-label="Business groups and registry preview">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 7fr)',
            columnGap: 24,
            rowGap: 12,
            alignItems: 'start',
            width: '100%',
          }}
        >
          {/* Row 1: section titles — minHeight keeps left/right headers aligned */}
          <div
            style={{
              minWidth: 0,
              minHeight: 40,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text strong style={{ fontSize: 15 }}>
              Business groups
            </Text>
            <Space size={8} wrap align="center">
              {groupId != null ? (
                <Button size="small" type="link" onClick={() => setGroupId(null)} style={{ padding: '0 4px' }}>
                  Clear selection
                </Button>
              ) : null}
              <Text type="secondary" style={{ fontSize: 12 }}>
                {filteredGroupsForPicker.length} of {groups.length}
                {selectedGroup ? (
                  <>
                    {' · '}
                    Filter preview: <Text code>{selectedGroup.code}</Text>
                  </>
                ) : (
                  <> · Preview: all groups</>
                )}
              </Text>
            </Space>
          </div>
          <div
            style={{
              minWidth: 0,
              minHeight: 40,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text strong style={{ fontSize: 15 }}>
              Domains &amp; sub-modules
            </Text>
            <Space size={8} wrap>
              <Button
                size="small"
                type="default"
                disabled={registryFoldDisabled || registrySearchActive || registryAllExpandedManual}
                onClick={expandAllRegistryRows}
                title={
                  registrySearchActive
                    ? 'Clear filters above to control rows manually; search mode expands all matches.'
                    : undefined
                }
              >
                Expand all
              </Button>
              <Button
                size="small"
                type="default"
                disabled={
                  registryFoldDisabled || registrySearchActive || manualRegistryExpandedKeys.length === 0
                }
                onClick={collapseAllRegistryRows}
                title={
                  registrySearchActive
                    ? 'Clear filters above to control rows manually; search mode expands all matches.'
                    : undefined
                }
              >
                Collapse all
              </Button>
            </Space>
          </div>

          {/* Row 2: filters — same label line height as right columns */}
          <div style={{ minWidth: 0, width: '100%' }}>
            <Text type="secondary" style={{ display: 'block', marginBottom: 4, fontSize: 11, lineHeight: '14px' }}>
              Search groups
            </Text>
            <Input
              allowClear
              placeholder="Code, name, owner, or id (space = all terms)"
              value={groupListQuery}
              onChange={(e) => setGroupListQuery(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 12,
              width: '100%',
              minWidth: 0,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4, fontSize: 11, lineHeight: '14px' }}>
                Business Group
              </Text>
              <Input
                allowClear
                placeholder="Group name or code"
                value={registryFilterBusiness}
                onChange={(e) => setRegistryFilterBusiness(e.target.value)}
                disabled={groups.length === 0}
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4, fontSize: 11, lineHeight: '14px' }}>
                Domain
              </Text>
              <Input
                allowClear
                placeholder="Domain / module text"
                value={registryFilterDomain}
                onChange={(e) => setRegistryFilterDomain(e.target.value)}
                disabled={groups.length === 0}
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4, fontSize: 11, lineHeight: '14px' }}>
                Owner
              </Text>
              <Input
                allowClear
                placeholder="Group owner name or id"
                value={registryFilterOwner}
                onChange={(e) => setRegistryFilterOwner(e.target.value)}
                disabled={groups.length === 0}
              />
            </div>
          </div>

          {/* Row 3: tables + footnotes */}
          <div style={{ minWidth: 0, width: '100%' }}>
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <Table<GroupSummary>
                rowKey={(g) => String(g.id)}
                size="small"
                pagination={false}
                columns={groupPickColumns}
                dataSource={filteredGroupsForPicker}
                tableLayout="fixed"
                scroll={{ x: 'max-content' }}
                locale={{
                  emptyText: groups.length === 0 ? 'No business groups' : 'No rows match filter',
                }}
                onRow={(record) => ({
                  onClick: () => setGroupId((prev) => (prev === record.id ? null : record.id)),
                  style: {
                    cursor: 'pointer',
                    background: groupId === record.id ? 'rgba(139, 127, 255, 0.12)' : undefined,
                  },
                })}
              />
              {groups.length > 0 && groupId == null ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Click a row to filter the registry preview and enable the tabs below; click the same row again to show
                  all groups again.
                </Text>
              ) : null}
              {selectedGroup != null && !filteredGroupsForPicker.some((g) => g.id === selectedGroup.id) ? (
                <Text type="warning" style={{ fontSize: 12 }}>
                  The selected group is hidden by the filter. Clear the search to see its row.
                </Text>
              ) : null}
            </Space>
          </div>
          <div style={{ minWidth: 0, width: '100%' }}>
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <Table<RegistryPreviewRow>
                rowKey={(r) => r.key}
                size="small"
                pagination={false}
                loading={registryLoading}
                columns={registryPreviewParentColumns}
                dataSource={registryPreviewRows}
                scroll={{ x: 'max-content' }}
                tableLayout="fixed"
                expandable={{
                  expandedRowKeys: registryExpandedRowKeys,
                  onExpandedRowsChange: onRegistryExpandedRowsChange,
                  rowExpandable: (r) => r.visibleSubs.length > 0,
                  expandedRowRender: (r) => (
                    <Table<RegistrySubModuleFlatRow>
                      rowKey={(s) => String(s.id)}
                      size="small"
                      pagination={false}
                      showHeader
                      columns={registrySubModuleNestedColumns}
                      dataSource={r.visibleSubs}
                      tableLayout="fixed"
                      scroll={{ x: 'max-content' }}
                      locale={{ emptyText: 'No modules' }}
                    />
                  ),
                }}
                locale={{
                  emptyText: registryLoading
                    ? 'Loading…'
                    : groups.length === 0
                      ? 'No business groups'
                      : 'No domains',
                }}
              />
              <Text type="secondary" style={{ fontSize: 11 }}>
                {registryPreviewRows.length} domain(s) · {registryPreviewSubCount} sub-module row(s)
                {registryDomainRows.length > 0
                  ? ` (loaded: ${registryDomainRows.length} domains / ${registrySubRows.length} sub-modules)`
                  : ''}
              </Text>
            </Space>
          </div>
        </div>
      </div>

      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div
          style={{
            maxWidth: 720,
            width: '100%',
            padding: '12px 16px',
            borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.08)',
            background: 'rgba(255,255,255,0.03)',
          }}
        >
          <Text type="secondary" style={{ display: 'block', marginBottom: 4, fontWeight: 600 }}>
            Business group
          </Text>
          <Text type="secondary" style={{ display: 'block', marginBottom: 10, fontSize: 12 }}>
            Same selection as the table on the left. Applies to Group Profile, Members &amp; Roles, and Domains &amp;
            sub-modules.
          </Text>
          <Select
            style={{ width: '100%', maxWidth: 520 }}
            placeholder="Select a business group"
            allowClear
            value={groupId ?? undefined}
            onChange={(v) => setGroupId(v ?? null)}
            disabled={groups.length === 0}
            showSearch
            optionFilterProp="label"
            options={groups.map((g) => ({
              value: g.id,
              label: `${g.code} — ${g.name}`,
            }))}
          />
        </div>
        <Tabs
          size="large"
          tabBarGutter={28}
          tabBarStyle={{ marginBottom: 4 }}
          activeKey={accessTab}
          onChange={(k) => setAccessTab(k as 'settings' | 'members' | 'registry')}
          items={[
          {
            key: 'settings',
            label: (
              <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.02em' }}>Group Profile</span>
            ),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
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
                    </div>
                    <div>
                      <Text type="secondary">Last updated (UTC)</Text>
                      <div>
                        <Text code style={{ fontSize: 13 }}>
                          {formatUtcLabel(selectedGroup?.updatedAt)}
                        </Text>
                      </div>
                    </div>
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
              <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.02em' }}>Members &amp; Roles</span>
            ),
            children: (
              <Space direction="vertical" size="large" style={{ width: '100%' }}>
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
              placeholder="Set role to Analyst…"
              style={{ width: 220 }}
              options={MEMBER_TAB_ROLE_OPTIONS_ANALYST}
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
              Search for users, select rows, then add as <Text strong>Business Group Analyst</Text> (draft). Use Save
              to apply. Designated owner is set under <Text strong>Platform → Business Groups</Text>, not here.
            </Text>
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
              <Text type="secondary">Adds as:</Text>
              <Text code style={{ fontSize: 13 }}>
                {MEMBER_TAB_ROLE_OPTIONS_ANALYST[0].label}
              </Text>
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
          {
            key: 'registry',
            label: (
              <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.02em' }}>
                Domains &amp; sub-modules
              </span>
            ),
            children: <GroupRegistryTab groupId={groupId} />,
          },
          ]}
        />
      </Space>
    </Space>
  )
}
