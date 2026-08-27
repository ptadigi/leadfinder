import { useMemo, type CSSProperties, type Key } from 'react';
import { Button, Card, Checkbox, Empty, Image, Pagination, Popover, Space, Spin, Tag, Tooltip, theme } from 'antd';
import { CaretDownOutlined, CaretUpOutlined, EnvironmentOutlined, GlobalOutlined, MailOutlined, PhoneOutlined, StarFilled } from '@ant-design/icons';
import type { CheckboxChangeEvent } from 'antd/es/checkbox';
import type { Lead } from '../../types/lead';
import { formatDate, truncate } from '../../utils/format';
import { normalizeEmailList } from '../../utils/email';
import type { TablePaginationConfig } from 'antd/es/table';

type SortOrder = 'asc' | 'desc';

interface Props {
  leads: Lead[];
  loading: boolean;
  pagination: TablePaginationConfig;
  onPageChange: (page: number, pageSize: number) => void;
  selectedRowKeys: Key[];
  onSelectChange: (keys: Key[]) => void;
  sortBy: string;
  sortOrder: SortOrder;
  onSortChange: (sortBy: string, sortOrder: SortOrder) => void;
}

export default function LeadsTable({ leads, loading, pagination, onPageChange, selectedRowKeys, onSelectChange, sortBy, sortOrder, onSortChange }: Props) {
  const { token } = theme.useToken();
  const current = Number(pagination.current || 1);
  const pageSize = Number(pagination.pageSize || 50);
  const total = Number(pagination.total || 0);

  const visibleIds = useMemo<Key[]>(() => leads.map((lead) => lead.id), [leads]);
  const selectedSet = useMemo(() => new Set(selectedRowKeys), [selectedRowKeys]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedSet.has(id));

  const setAllVisibleSelected = (checked: boolean) => {
    if (checked) {
      onSelectChange(Array.from(new Set([...selectedRowKeys, ...visibleIds])));
      return;
    }
    onSelectChange(selectedRowKeys.filter((id) => !visibleIds.includes(id)));
  };

  const handleToggleAll = (event: CheckboxChangeEvent) => {
    setAllVisibleSelected(event.target.checked);
  };

  const handleToggleOne = (id: Key, checked: boolean) => {
    if (checked) {
      onSelectChange(Array.from(new Set([...selectedRowKeys, id])));
      return;
    }
    onSelectChange(selectedRowKeys.filter((key) => key !== id));
  };

  const cellStyle: CSSProperties = {
    padding: '12px 14px',
    borderBottom: `1px solid ${token.colorBorderSecondary}`,
    whiteSpace: 'nowrap',
    verticalAlign: 'middle',
  };

  const mutedStyle: CSSProperties = { color: token.colorTextTertiary };

  const previewRowStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr)',
    gap: 8,
    alignItems: 'start',
    lineHeight: 1.45,
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
    maxWidth: '100%',
  };
  const previewTextStyle: CSSProperties = {
    display: 'block',
    minWidth: 0,
    maxWidth: '100%',
    width: '100%',
    whiteSpace: 'normal',
    overflow: 'hidden',
    overflowWrap: 'break-word',
    wordBreak: 'normal',
    lineBreak: 'auto',
  };

  const qualityColor = (label?: Lead['quality_label']) => {
    if (label === 'Hot Lead') return 'green';
    if (label === 'Good Lead') return 'blue';
    if (label === 'Need Review') return 'orange';
    if (label === 'Low Quality') return 'default';
    return 'default';
  };

  const isUsableThumbnail = (url?: string | null) => {
    if (!url || !/^https?:\/\//i.test(url)) return false;
    return !/(\/maps\/vt|\/maps\/api\/staticmap|gstatic\.com\/images\/icons|googlelogo|data=)/i.test(url);
  };

  const renderLeadPreview = (lead: Lead, mapsUrl: string) => {
    const thumbnailUrl = isUsableThumbnail(lead.thumbnail_url) ? lead.thumbnail_url : null;

    return (
    <div style={{ width: 404, maxWidth: 'calc(100vw - 48px)', overflow: 'hidden', boxSizing: 'border-box' }}>
      {thumbnailUrl ? (
        <Image
          src={thumbnailUrl}
          alt={lead.name}
          preview={false}
          fallback="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='380' height='180'%3E%3Crect width='380' height='180' fill='%23f5f5f5'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23999' font-family='Arial' font-size='14'%3EKhông tải được ảnh%3C/text%3E%3C/svg%3E"
          style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 14, marginBottom: 14, display: 'block' }}
        />
      ) : (
        <div style={{ height: 130, borderRadius: 14, background: token.colorFillAlter, display: 'grid', placeItems: 'center', marginBottom: 14, color: token.colorTextTertiary }}>
          Chưa có ảnh Google Maps
        </div>
      )}
      <div style={{ display: 'grid', gap: 10, minWidth: 0, maxWidth: '100%' }}>
        <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.35, ...previewTextStyle }}>
          {lead.name}
        </div>
        <Space wrap size={[6, 6]}>
          {lead.quality_label ? <Tag color={qualityColor(lead.quality_label)}>{lead.quality_score ?? 0} - {lead.quality_label}</Tag> : null}
          {lead.rating ? <Tag color="gold"><StarFilled /> {lead.rating.toFixed(1)}{lead.review_count ? ` (${lead.review_count})` : ''}</Tag> : null}
          {lead.category ? <Tag color="red">{lead.category}</Tag> : null}
          {lead.search_keyword ? <Tag>{lead.search_keyword}</Tag> : null}
        </Space>
        {lead.address ? (
          <div style={previewRowStyle}>
            <EnvironmentOutlined style={{ color: '#ff4d4f', marginTop: 3 }} />
            <span style={previewTextStyle}>{lead.address}</span>
          </div>
        ) : null}
        {lead.phone ? (
          <div style={previewRowStyle}>
            <PhoneOutlined style={{ color: '#52c41a', marginTop: 3 }} />
            <span style={previewTextStyle}>{lead.phone}</span>
          </div>
        ) : null}
        {lead.email ? (
          <div style={previewRowStyle}>
            <MailOutlined style={{ color: '#1890ff', marginTop: 3 }} />
            <span style={previewTextStyle}>{truncate(normalizeEmailList(lead.email, 1)[0] || lead.email, 48)}</span>
          </div>
        ) : null}
        <Space wrap size={[12, 6]}>
          {lead.website ? <a href={lead.website} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}><GlobalOutlined /> Website</a> : null}
          {mapsUrl ? <a href={mapsUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}><EnvironmentOutlined /> Mở trên Google Maps</a> : null}
        </Space>
      </div>
    </div>
    );
  };

  const sortableHeader = (label: string, field: string, width: number, align: CSSProperties['textAlign'] = 'left') => {
    const active = sortBy === field;
    const nextOrder: SortOrder = active && sortOrder === 'asc' ? 'desc' : 'asc';

    return (
      <th style={{ ...cellStyle, textAlign: align, width }}>
        <Button
          type="text"
          size="small"
          onClick={() => onSortChange(field, nextOrder)}
          style={{ padding: 0, height: 'auto', fontWeight: 700, color: token.colorText, display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          {label}
          {active ? (sortOrder === 'asc' ? <CaretUpOutlined /> : <CaretDownOutlined />) : null}
        </Button>
      </th>
    );
  };

  return (
    <Card styles={{ body: { padding: 0 } }}>
      <Spin spinning={loading}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 1100, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: token.colorFillAlter }}>
                <th
                  style={{ ...cellStyle, width: 48, textAlign: 'center', cursor: visibleIds.length > 0 ? 'pointer' : 'default' }}
                  onClick={visibleIds.length > 0 ? () => setAllVisibleSelected(!allVisibleSelected) : undefined}
                >
                  <Checkbox
                    checked={allVisibleSelected}
                    indeterminate={!allVisibleSelected && someVisibleSelected}
                    onChange={handleToggleAll}
                    onClick={(event) => event.stopPropagation()}
                  />
                </th>
                {sortableHeader('Tên Map', 'name', 220)}
                {sortableHeader('Quality', 'quality_score', 130)}
                {sortableHeader('SĐT', 'phone', 150)}
                {sortableHeader('Email', 'email', 220)}
                {sortableHeader('Địa chỉ', 'address', 280)}
                {sortableHeader('Đánh giá', 'rating', 100)}
                {sortableHeader('Từ khóa', 'search_keyword', 140)}
                {sortableHeader('Web', 'website', 80, 'center')}
                {sortableHeader('Ngày tạo', 'created_at', 160)}
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => {
                const mapsUrl = lead.address
                  ? lead.latitude && lead.longitude
                    ? `https://www.google.com/maps?q=${lead.latitude},${lead.longitude}`
                    : `https://www.google.com/maps/search/${encodeURIComponent((lead.name || '') + ' ' + lead.address)}`
                  : '';

                return (
                  <tr
                    key={lead.id}
                    onClick={() => handleToggleOne(lead.id, !selectedSet.has(lead.id))}
                    style={{
                      cursor: 'pointer',
                      background: selectedSet.has(lead.id) ? token.colorFillSecondary : undefined,
                    }}
                  >
                    <td style={{ ...cellStyle, textAlign: 'center' }}>
                      <Checkbox
                        checked={selectedSet.has(lead.id)}
                        onChange={(event) => handleToggleOne(lead.id, event.target.checked)}
                        onClick={(event) => event.stopPropagation()}
                      />
                    </td>
                    <td style={cellStyle}>
                      <Popover
                        content={renderLeadPreview(lead, mapsUrl)}
                        placement="right"
                        trigger="hover"
                        mouseEnterDelay={0.15}
                        overlayStyle={{ maxWidth: 428 }}
                        overlayInnerStyle={{ width: 428, maxWidth: 'calc(100vw - 24px)', padding: 12, overflow: 'hidden' }}
                      >
                        <strong>{truncate(lead.name, 35)}</strong>
                      </Popover>
                    </td>
                    <td style={cellStyle}>
                      {lead.quality_label ? (
                        <Tooltip title={lead.quality_reasons?.join(', ') || 'Quality score'}>
                          <Tag color={qualityColor(lead.quality_label)}>{lead.quality_score ?? 0} - {lead.quality_label}</Tag>
                        </Tooltip>
                      ) : <span style={mutedStyle}>-</span>}
                    </td>
                    <td style={cellStyle}>
                      {lead.phone ? (
                        <Space><PhoneOutlined style={{ color: '#52c41a' }} />{lead.phone}</Space>
                      ) : <span style={mutedStyle}>-</span>}
                    </td>
                    <td style={cellStyle}>
                      {lead.email ? (() => {
                        const emails = normalizeEmailList(lead.email, 2);
                        if (emails.length === 0) {
                          return <span style={mutedStyle}>-</span>;
                        }

                        return (
                          <Tooltip title={emails.join(', ')}>
                            <Space direction="vertical" size={2}>
                              {emails.map((email) => (
                                <Space key={email}>
                                  <MailOutlined style={{ color: '#1890ff' }} />
                                  {truncate(email, 28)}
                                </Space>
                              ))}
                            </Space>
                          </Tooltip>
                        );
                      })() : <span style={mutedStyle}>-</span>}
                    </td>
                    <td style={cellStyle}>
                      {lead.address ? (
                        <Tooltip title={lead.address}>
                          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
                            <EnvironmentOutlined style={{ marginRight: 4 }} />{truncate(lead.address, 35)}
                          </a>
                        </Tooltip>
                      ) : <span style={mutedStyle}>-</span>}
                    </td>
                    <td style={cellStyle}>
                      {lead.rating ? (
                        <Space><StarFilled style={{ color: '#faad14' }} />{lead.rating.toFixed(1)}</Space>
                      ) : <span style={mutedStyle}>-</span>}
                    </td>
                    <td style={cellStyle}>
                      {lead.search_keyword ? <Tag color="red">{truncate(lead.search_keyword, 20)}</Tag> : <span style={mutedStyle}>-</span>}
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'center' }}>
                      {lead.website ? (
                        <a href={lead.website} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}><GlobalOutlined /></a>
                      ) : <span style={mutedStyle}>-</span>}
                    </td>
                    <td style={cellStyle}>{formatDate(lead.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!loading && leads.length === 0 && (
          <div style={{ padding: 32 }}>
            <Empty description="Chưa có leads" />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, padding: 16 }}>
          <span style={mutedStyle}>Tổng: {total} leads</span>
          <Pagination
            current={current}
            pageSize={pageSize}
            total={total}
            showSizeChanger
            onChange={onPageChange}
          />
        </div>
      </Spin>
    </Card>
  );
}
