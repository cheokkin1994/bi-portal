import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, Form, Input, Modal, Popconfirm, Space, Table, Typography, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  CODE_FIELD_HINT,
  CODE_VALIDATION_MESSAGE,
  isValidStableCode,
  suggestStableCodeFromLabel,
} from './stableCodeField'
import { EM_DASH, formatUtcLabel } from './formatUtc'

const { Text } = Typography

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

const stableCodeFormRules = [
  { required: true, message: 'Required' },
  () => ({
    validator(_: unknown, value: string | undefined) {
      if (!value?.trim()) return Promise.resolve()
      if (!isValidStableCode(value)) return Promise.reject(new Error(CODE_VALIDATION_MESSAGE))
      return Promise.resolve()
    },
  }),
]

export type BusinessDomainRow = {
  id: number
  code: string
  name: string
  description?: string | null
  proposerUserId?: number | null
  proposerDisplayName?: string | null
  /** ISO-8601 from API (registration / propose time). */
  proposedAt?: string | null
  /** ISO-8601 from API (last name/description change). */
  updatedAt?: string | null
}

export type BusinessSubModuleRow = {
  id: number
  domainId: number
  code: string
  name: string
  description?: string | null
  proposerUserId?: number | null
  proposerDisplayName?: string | null
  proposedAt?: string | null
  updatedAt?: string | null
}

type Props = {
  groupId: number | null
}

export default function GroupRegistryTab({ groupId }: Props) {
  const [domains, setDomains] = useState<BusinessDomainRow[]>([])
  const [selectedDomainId, setSelectedDomainId] = useState<number | null>(null)
  const [subModules, setSubModules] = useState<BusinessSubModuleRow[]>([])
  const [loadingDomains, setLoadingDomains] = useState(false)
  const [loadingSubs, setLoadingSubs] = useState(false)

  const [domainModalOpen, setDomainModalOpen] = useState(false)
  const [domainEditing, setDomainEditing] = useState<BusinessDomainRow | null>(null)
  const [domainSaving, setDomainSaving] = useState(false)
  const [domainForm] = Form.useForm<{
    code: string
    name: string
    description?: string
  }>()

  const [subModalOpen, setSubModalOpen] = useState(false)
  const [subEditing, setSubEditing] = useState<BusinessSubModuleRow | null>(null)
  const [subSaving, setSubSaving] = useState(false)
  const [subForm] = Form.useForm<{
    code: string
    name: string
    description?: string
  }>()

  const domainCodeManualRef = useRef(false)
  const subCodeManualRef = useRef(false)

  const [domainQuery, setDomainQuery] = useState('')
  const [subModuleQuery, setSubModuleQuery] = useState('')

  useEffect(() => {
    setSelectedDomainId(null)
    setDomains([])
    setSubModules([])
    setDomainQuery('')
    setSubModuleQuery('')
  }, [groupId])

  const loadDomains = useCallback(async () => {
    if (groupId == null) return
    setLoadingDomains(true)
    try {
      const data = await jsonFetch<BusinessDomainRow[]>(`/api/access/groups/${groupId}/domains`)
      setDomains(data)
      setSelectedDomainId((prev) => {
        if (prev != null && data.some((d) => d.id === prev)) return prev
        return data[0]?.id ?? null
      })
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Load domains failed')
      setDomains([])
    } finally {
      setLoadingDomains(false)
    }
  }, [groupId])

  const loadSubModules = useCallback(async () => {
    if (groupId == null || selectedDomainId == null) {
      setSubModules([])
      return
    }
    if (!domains.some((d) => d.id === selectedDomainId)) {
      setSubModules([])
      return
    }
    setLoadingSubs(true)
    try {
      const data = await jsonFetch<BusinessSubModuleRow[]>(
        `/api/access/groups/${groupId}/domains/${selectedDomainId}/sub-modules`,
      )
      setSubModules(data)
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Load sub-modules failed')
      setSubModules([])
    } finally {
      setLoadingSubs(false)
    }
  }, [groupId, selectedDomainId, domains])

  useEffect(() => {
    void loadDomains()
  }, [loadDomains])

  useEffect(() => {
    void loadSubModules()
  }, [loadSubModules])

  const selectedDomain = useMemo(
    () => domains.find((d) => d.id === selectedDomainId) ?? null,
    [domains, selectedDomainId],
  )

  const filteredDomains = useMemo(() => {
    const raw = domainQuery.trim().toLowerCase()
    if (!raw) return domains
    const tokens = raw.split(/\s+/).filter(Boolean)
    return domains.filter((d) => {
      const code = d.code.toLowerCase()
      const name = d.name.toLowerCase()
      const desc = (d.description ?? '').toLowerCase()
      const propName = (d.proposerDisplayName ?? '').toLowerCase()
      const propId = d.proposerUserId != null ? String(d.proposerUserId) : ''
      const proposed = (d.proposedAt ?? '').toLowerCase()
      const updated = (d.updatedAt ?? '').toLowerCase()
      const idStr = String(d.id)
      return tokens.every(
        (t) =>
          code.includes(t) ||
          name.includes(t) ||
          desc.includes(t) ||
          propName.includes(t) ||
          propId.includes(t) ||
          proposed.includes(t) ||
          updated.includes(t) ||
          idStr.includes(t),
      )
    })
  }, [domains, domainQuery])

  const filteredSubModules = useMemo(() => {
    const raw = subModuleQuery.trim().toLowerCase()
    if (!raw) return subModules
    const tokens = raw.split(/\s+/).filter(Boolean)
    return subModules.filter((s) => {
      const code = s.code.toLowerCase()
      const name = s.name.toLowerCase()
      const desc = (s.description ?? '').toLowerCase()
      const propName = (s.proposerDisplayName ?? '').toLowerCase()
      const propId = s.proposerUserId != null ? String(s.proposerUserId) : ''
      const proposed = (s.proposedAt ?? '').toLowerCase()
      const updated = (s.updatedAt ?? '').toLowerCase()
      const idStr = String(s.id)
      return tokens.every(
        (t) =>
          code.includes(t) ||
          name.includes(t) ||
          desc.includes(t) ||
          propName.includes(t) ||
          propId.includes(t) ||
          proposed.includes(t) ||
          updated.includes(t) ||
          idStr.includes(t),
      )
    })
  }, [subModules, subModuleQuery])

  const openCreateDomain = () => {
    setDomainEditing(null)
    domainCodeManualRef.current = false
    domainForm.resetFields()
    setDomainModalOpen(true)
  }

  const openEditDomain = (d: BusinessDomainRow) => {
    setDomainEditing(d)
    domainForm.setFieldsValue({
      code: d.code,
      name: d.name,
      description: d.description ?? '',
    })
    setDomainModalOpen(true)
  }

  const saveDomain = async () => {
    if (groupId == null) return
    try {
      const v = await domainForm.validateFields()
      setDomainSaving(true)
      if (domainEditing) {
        await jsonFetch(`/api/access/groups/${groupId}/domains/${domainEditing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: v.name.trim(),
            description: v.description?.trim() || null,
          }),
        })
        message.success('Domain updated')
      } else {
        await jsonFetch(`/api/access/groups/${groupId}/domains`, {
          method: 'POST',
          body: JSON.stringify({
            code: v.code.trim(),
            name: v.name.trim(),
            description: v.description?.trim() || null,
          }),
        })
        message.success('Domain added')
      }
      setDomainModalOpen(false)
      await loadDomains()
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return
      message.error(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setDomainSaving(false)
    }
  }

  const deleteDomain = async (d: BusinessDomainRow) => {
    if (groupId == null) return
    try {
      await jsonFetch(`/api/access/groups/${groupId}/domains/${d.id}`, { method: 'DELETE' })
      message.success('Domain removed')
      if (selectedDomainId === d.id) setSelectedDomainId(null)
      await loadDomains()
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Delete failed')
    }
  }

  const openCreateSub = () => {
    if (selectedDomainId == null) {
      message.info('Select a business domain first.')
      return
    }
    setSubEditing(null)
    subCodeManualRef.current = false
    subForm.resetFields()
    setSubModalOpen(true)
  }

  const openEditSub = (s: BusinessSubModuleRow) => {
    setSubEditing(s)
    subForm.setFieldsValue({
      code: s.code,
      name: s.name,
      description: s.description ?? '',
    })
    setSubModalOpen(true)
  }

  const saveSub = async () => {
    if (groupId == null || selectedDomainId == null) return
    try {
      const v = await subForm.validateFields()
      setSubSaving(true)
      if (subEditing) {
        await jsonFetch(`/api/access/groups/${groupId}/sub-modules/${subEditing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: v.name.trim(),
            description: v.description?.trim() || null,
          }),
        })
        message.success('Sub-module updated')
      } else {
        await jsonFetch(`/api/access/groups/${groupId}/domains/${selectedDomainId}/sub-modules`, {
          method: 'POST',
          body: JSON.stringify({
            code: v.code.trim(),
            name: v.name.trim(),
            description: v.description?.trim() || null,
          }),
        })
        message.success('Sub-module added')
      }
      setSubModalOpen(false)
      await loadSubModules()
    } catch (e) {
      if (e && typeof e === 'object' && 'errorFields' in e) return
      message.error(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSubSaving(false)
    }
  }

  const deleteSub = async (s: BusinessSubModuleRow) => {
    if (groupId == null) return
    try {
      await jsonFetch(`/api/access/groups/${groupId}/sub-modules/${s.id}`, { method: 'DELETE' })
      message.success('Sub-module removed')
      await loadSubModules()
    } catch (e) {
      message.error(e instanceof Error ? e.message : 'Delete failed')
    }
  }

  const domainColumns: ColumnsType<BusinessDomainRow> = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      sorter: (a, b) => a.code.localeCompare(b.code),
      render: (c) => <Text code>{c}</Text>,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      sorter: (a, b) => (a.description ?? '').localeCompare(b.description ?? ''),
      render: (v: string | null | undefined) => v ?? EM_DASH,
    },
    {
      title: 'Proposer',
      key: 'proposer',
      width: 220,
      ellipsis: true,
      sorter: (a, b) =>
        (a.proposerDisplayName ?? '').localeCompare(b.proposerDisplayName ?? '', undefined, { numeric: true }),
      render: (_, d) =>
        d.proposerDisplayName ? (
          <span>
            {d.proposerDisplayName}
            {d.proposerUserId != null ? (
              <Text type="secondary" style={{ marginLeft: 8 }} code>
                #{d.proposerUserId}
              </Text>
            ) : null}
          </span>
        ) : (
          <Text type="secondary">{EM_DASH}</Text>
        ),
    },
    {
      title: 'Proposed (UTC)',
      key: 'proposedAt',
      width: 186,
      sorter: (a, b) => (a.proposedAt ?? '').localeCompare(b.proposedAt ?? ''),
      render: (_, d) => (
        <Text code style={{ fontSize: 12 }}>
          {formatUtcLabel(d.proposedAt)}
        </Text>
      ),
    },
    {
      title: 'Updated (UTC)',
      key: 'updatedAt',
      width: 186,
      sorter: (a, b) => (a.updatedAt ?? '').localeCompare(b.updatedAt ?? ''),
      render: (_, d) => (
        <Text code style={{ fontSize: 12 }}>
          {formatUtcLabel(d.updatedAt)}
        </Text>
      ),
    },
    {
      title: '',
      key: 'act',
      width: 160,
      render: (_, d) => (
        <div role="presentation" onClick={(e) => e.stopPropagation()}>
          <Space size="small">
            <Button type="link" size="small" onClick={() => openEditDomain(d)}>
              Edit
            </Button>
            <Popconfirm title="Delete this domain and all its sub-modules?" onConfirm={() => void deleteDomain(d)}>
              <Button type="link" size="small" danger>
                Delete
              </Button>
            </Popconfirm>
          </Space>
        </div>
      ),
    },
  ]

  const subColumns: ColumnsType<BusinessSubModuleRow> = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      sorter: (a, b) => a.code.localeCompare(b.code),
      render: (c) => <Text code>{c}</Text>,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      sorter: (a, b) => (a.description ?? '').localeCompare(b.description ?? ''),
      render: (v: string | null | undefined) => v ?? EM_DASH,
    },
    {
      title: 'Proposer',
      key: 'proposer',
      width: 220,
      ellipsis: true,
      sorter: (a, b) =>
        (a.proposerDisplayName ?? '').localeCompare(b.proposerDisplayName ?? '', undefined, { numeric: true }),
      render: (_, s) =>
        s.proposerDisplayName ? (
          <span>
            {s.proposerDisplayName}
            {s.proposerUserId != null ? (
              <Text type="secondary" style={{ marginLeft: 8 }} code>
                #{s.proposerUserId}
              </Text>
            ) : null}
          </span>
        ) : (
          <Text type="secondary">{EM_DASH}</Text>
        ),
    },
    {
      title: 'Proposed (UTC)',
      key: 'proposedAt',
      width: 186,
      sorter: (a, b) => (a.proposedAt ?? '').localeCompare(b.proposedAt ?? ''),
      render: (_, s) => (
        <Text code style={{ fontSize: 12 }}>
          {formatUtcLabel(s.proposedAt)}
        </Text>
      ),
    },
    {
      title: 'Updated (UTC)',
      key: 'updatedAt',
      width: 186,
      sorter: (a, b) => (a.updatedAt ?? '').localeCompare(b.updatedAt ?? ''),
      render: (_, s) => (
        <Text code style={{ fontSize: 12 }}>
          {formatUtcLabel(s.updatedAt)}
        </Text>
      ),
    },
    {
      title: '',
      key: 'act',
      width: 140,
      render: (_, s) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => openEditSub(s)}>
            Edit
          </Button>
          <Popconfirm title="Delete this sub-module?" onConfirm={() => void deleteSub(s)}>
            <Button type="link" size="small" danger>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  if (groupId == null) {
    return (
      <Text type="secondary">Select a business group above to manage domains and sub-modules.</Text>
    )
  }

  return (
    <>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <div className="interaction-panel">
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Proposer is determined on the server (current user after login, or optional dev default).
            </Text>
            <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
              <Text strong style={{ fontSize: 15 }}>
                Business domains (BU)
              </Text>
              <Button type="primary" onClick={openCreateDomain}>
                Add domain
              </Button>
            </Space>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Register domains for this group, then add sub-modules under each domain. Click a row to select it.
            </Text>
            <Space wrap align="center" style={{ width: '100%', justifyContent: 'space-between' }}>
              <Input
                allowClear
                placeholder="Filter domains: code, name, description, proposer, dates, or ID (space = all terms)"
                value={domainQuery}
                onChange={(e) => setDomainQuery(e.target.value)}
                style={{ minWidth: 260, maxWidth: 560, flex: '1 1 260px' }}
              />
              <Text type="secondary">
                {filteredDomains.length} of {domains.length}
              </Text>
            </Space>
            <Table<BusinessDomainRow>
              rowKey={(d) => String(d.id)}
              loading={loadingDomains}
              columns={domainColumns}
              dataSource={filteredDomains}
              pagination={false}
              size="small"
              scroll={{ x: 1280 }}
              locale={{ emptyText: domains.length === 0 ? 'No domains yet' : 'No rows match filter' }}
              onRow={(record) => ({
                onClick: () => setSelectedDomainId(record.id),
                style: {
                  cursor: 'pointer',
                  background:
                    selectedDomainId === record.id ? 'rgba(139, 127, 255, 0.12)' : undefined,
                },
              })}
            />
          </Space>
        </div>

        <Card
          size="small"
          title={
            <span>
              Sub-modules
              {selectedDomain ? (
                <Text type="secondary" style={{ marginLeft: 8, fontWeight: 400 }}>
                  — {selectedDomain.name} ({selectedDomain.code})
                </Text>
              ) : (
                <Text type="secondary" style={{ marginLeft: 8, fontWeight: 400 }}>
                  — select a domain row
                </Text>
              )}
            </span>
          }
          styles={{ title: { color: 'rgba(255,255,255,0.85)' } }}
          extra={
            <Button type="primary" disabled={selectedDomainId == null} onClick={openCreateSub}>
              Add sub-module
            </Button>
          }
        >
          <Space direction="vertical" size="small" style={{ width: '100%', marginBottom: 10 }}>
            <Space wrap align="center" style={{ width: '100%', justifyContent: 'space-between' }}>
              <Input
                allowClear
                placeholder="Filter sub-modules: code, name, description, proposer, dates, or ID (space = all terms)"
                value={subModuleQuery}
                onChange={(e) => setSubModuleQuery(e.target.value)}
                disabled={selectedDomainId == null}
                style={{ minWidth: 260, maxWidth: 560, flex: '1 1 260px' }}
              />
              <Text type="secondary">
                {selectedDomainId == null
                  ? '—'
                  : `${filteredSubModules.length} of ${subModules.length}`}
              </Text>
            </Space>
          </Space>
          <Table<BusinessSubModuleRow>
            rowKey={(s) => String(s.id)}
            loading={loadingSubs}
            columns={subColumns}
            dataSource={filteredSubModules}
            pagination={false}
            size="small"
            scroll={{ x: 1280 }}
            locale={{
              emptyText:
                selectedDomainId == null
                  ? 'Select a domain above'
                  : subModules.length === 0
                    ? 'No sub-modules in this domain yet'
                    : 'No rows match filter',
            }}
          />
        </Card>
      </Space>

      <Modal
        title={domainEditing ? 'Edit domain' : 'Add domain'}
        open={domainModalOpen}
        onOk={() => void saveDomain()}
        onCancel={() => setDomainModalOpen(false)}
        confirmLoading={domainSaving}
        destroyOnClose
        width={480}
      >
        <Form form={domainForm} layout="vertical" style={{ marginTop: 8 }}>
          <Form.Item
            name="code"
            label="Code"
            rules={stableCodeFormRules}
            extra={
              domainEditing ? (
                <>Immutable after creation. {CODE_FIELD_HINT}</>
              ) : (
                <>
                  {CODE_FIELD_HINT}{' '}
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0, height: 'auto', fontSize: 12 }}
                    onClick={() => {
                      const name = domainForm.getFieldValue('name') as string | undefined
                      domainForm.setFieldsValue({ code: suggestStableCodeFromLabel(name ?? '') })
                      domainCodeManualRef.current = false
                    }}
                  >
                    Suggest from display name
                  </Button>
                </>
              )
            }
          >
            <Input
              disabled={!!domainEditing}
              placeholder="e.g. finance"
              autoComplete="off"
              onChange={() => {
                domainCodeManualRef.current = true
              }}
            />
          </Form.Item>
          <Form.Item name="name" label="Display name" rules={[{ required: true, message: 'Required' }]}>
            <Input
              onChange={(e) => {
                if (domainEditing) return
                if (domainCodeManualRef.current) return
                domainForm.setFieldsValue({ code: suggestStableCodeFromLabel(e.target.value) })
              }}
            />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} allowClear />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={subEditing ? 'Edit sub-module' : 'Add sub-module'}
        open={subModalOpen}
        onOk={() => void saveSub()}
        onCancel={() => setSubModalOpen(false)}
        confirmLoading={subSaving}
        destroyOnClose
        width={480}
      >
        <Form form={subForm} layout="vertical" style={{ marginTop: 8 }}>
          <Form.Item
            name="code"
            label="Code"
            rules={stableCodeFormRules}
            extra={
              subEditing ? (
                <>Immutable after creation. {CODE_FIELD_HINT}</>
              ) : (
                <>
                  {CODE_FIELD_HINT}{' '}
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0, height: 'auto', fontSize: 12 }}
                    onClick={() => {
                      const name = subForm.getFieldValue('name') as string | undefined
                      subForm.setFieldsValue({ code: suggestStableCodeFromLabel(name ?? '') })
                      subCodeManualRef.current = false
                    }}
                  >
                    Suggest from display name
                  </Button>
                </>
              )
            }
          >
            <Input
              disabled={!!subEditing}
              placeholder="e.g. ar_ap"
              autoComplete="off"
              onChange={() => {
                subCodeManualRef.current = true
              }}
            />
          </Form.Item>
          <Form.Item name="name" label="Display name" rules={[{ required: true, message: 'Required' }]}>
            <Input
              onChange={(e) => {
                if (subEditing) return
                if (subCodeManualRef.current) return
                subForm.setFieldsValue({ code: suggestStableCodeFromLabel(e.target.value) })
              }}
            />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} allowClear />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
