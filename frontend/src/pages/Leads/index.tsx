import { useState, useMemo, useCallback } from 'react';
import type { Key } from 'react';
import { Alert, Button, Input, Modal, Select, Segmented, Space, message } from 'antd';
import { useLeads } from '../../hooks/queries/useLeads';
import { useStats } from '../../hooks/queries/useStats';
import PageHeader from '../../components/PageHeader';
import LeadsTable from './LeadsTable';
import LeadsFilters from './LeadsFilters';
import ExportButton from './ExportButton';
import type { LeadQualityLabel, PhoneType } from '../../types/lead';

type SavedLeadView = {
  id: string;
  name: string;
  smartView: string;
  search: string;
  keyword: string;
  hasPhone: boolean;
  hasEmail: boolean;
  qualityLabel: LeadQualityLabel | '';
  phoneType: PhoneType | '';
  sortBy: string;
  sortOrder: 'asc' | 'desc';
};

const SAVED_VIEWS_KEY = 'leadfinder.savedLeadViews';

export default function Leads() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [hasPhone, setHasPhone] = useState(false);
  const [hasEmail, setHasEmail] = useState(false);
  const [qualityLabel, setQualityLabel] = useState<LeadQualityLabel | ''>('');
  const [phoneType, setPhoneType] = useState<PhoneType | ''>('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [smartView, setSmartView] = useState('all');
  const [savedViews, setSavedViews] = useState<SavedLeadView[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED_VIEWS_KEY) || '[]') as SavedLeadView[];
    } catch {
      return [];
    }
  });
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [viewName, setViewName] = useState('');

  const activeFilters = useMemo(() => {
    const preset = {
      hasPhone,
      hasEmail,
      qualityLabel,
      phoneType,
    };

    if (smartView === 'hot') return { hasPhone: false, hasEmail: false, qualityLabel: 'Hot Lead' as LeadQualityLabel, phoneType: '' as PhoneType | '' };
    if (smartView === 'zalo') return { hasPhone: true, hasEmail: false, qualityLabel: '' as LeadQualityLabel | '', phoneType: 'mobile' as PhoneType };
    if (smartView === 'review') return { hasPhone: false, hasEmail: false, qualityLabel: 'Need Review' as LeadQualityLabel, phoneType: '' as PhoneType | '' };
    if (smartView === 'low') return { hasPhone: false, hasEmail: false, qualityLabel: 'Low Quality' as LeadQualityLabel, phoneType: '' as PhoneType | '' };
    return preset;
  }, [hasEmail, hasPhone, phoneType, qualityLabel, smartView]);

  const queryParams = useMemo(() => ({ page, limit: pageSize, search, keyword, ...activeFilters, sortBy, sortOrder }), [activeFilters, keyword, page, pageSize, search, sortBy, sortOrder]);
  const { data, isLoading } = useLeads(queryParams);
  const { data: stats } = useStats();

  const keywords = useMemo(() => {
    return (stats?.keywords || []).filter((v, i, a) => a.indexOf(v) === i);
  }, [stats]);

  const leads = useMemo(() => data?.data || [], [data?.data]);
  const pagination = useMemo(() => ({
    current: page,
    pageSize,
    total: data?.pagination?.total || 0,
  }), [data?.pagination?.total, page, pageSize]);

  const handlePageChange = useCallback((p: number, ps: number) => {
    setPage(p);
    setPageSize(ps);
  }, []);

  const handleFilterChange = useCallback((filters: {
    search: string;
    keyword: string;
    hasPhone: boolean;
    hasEmail: boolean;
    qualityLabel: LeadQualityLabel | '';
    phoneType: PhoneType | '';
  }) => {
    setSearch(filters.search);
    setKeyword(filters.keyword);
    setHasPhone(filters.hasPhone);
    setHasEmail(filters.hasEmail);
    setQualityLabel(filters.qualityLabel);
    setPhoneType(filters.phoneType);
    setPage(1);
    setSelectedRowKeys([]);
  }, []);

  const handleSortChange = (nextSortBy: string, nextSortOrder: 'asc' | 'desc') => {
    setSortBy(nextSortBy);
    setSortOrder(nextSortOrder);
    setPage(1);
    setSelectedRowKeys([]);
  };

  const persistSavedViews = (views: SavedLeadView[]) => {
    setSavedViews(views);
    localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(views));
  };

  const handleSaveView = () => {
    const name = viewName.trim();
    if (!name) {
      message.warning('Nhập tên view trước khi lưu');
      return;
    }

    const nextView: SavedLeadView = {
      id: `${Date.now()}`,
      name,
      smartView,
      search,
      keyword,
      hasPhone,
      hasEmail,
      qualityLabel,
      phoneType,
      sortBy,
      sortOrder,
    };
    persistSavedViews([nextView, ...savedViews.filter((view) => view.name !== name)].slice(0, 20));
    setSaveModalOpen(false);
    setViewName('');
    message.success('Đã lưu view');
  };

  const applySavedView = (id: string) => {
    const view = savedViews.find((item) => item.id === id);
    if (!view) return;
    setSmartView(view.smartView);
    setSearch(view.search);
    setKeyword(view.keyword);
    setHasPhone(view.hasPhone);
    setHasEmail(view.hasEmail);
    setQualityLabel(view.qualityLabel);
    setPhoneType(view.phoneType);
    setSortBy(view.sortBy);
    setSortOrder(view.sortOrder);
    setPage(1);
    setSelectedRowKeys([]);
    message.success(`Đã áp dụng bộ lọc "${view.name}"`);
  };

  const deleteSavedView = (id: string) => {
    persistSavedViews(savedViews.filter((view) => view.id !== id));
    message.success('Đã xóa bộ lọc đã lưu');
  };

  return (
    <div>
      <PageHeader
        title="Danh sách lead"
        description="Danh sách khách hàng tiềm năng đã thu thập"
        extra={<ExportButton selectedIds={selectedRowKeys} filters={{ search, keyword, ...activeFilters }} viewLabel={smartView} />}
      />
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Lead Quality là điểm ưu tiên gọi/chăm sóc lead"
        description="Điểm 0-100 được tính từ chất lượng SĐT, độ khớp ngành/từ khóa, tên + địa chỉ + Google Place ID, email/website, rating/review và độ duy nhất. Hot Lead nên xử lý trước; Need Review cần kiểm tra lại; Low Quality thường thiếu thông tin liên hệ hoặc dữ liệu yếu."
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          placeholder="Bộ lọc đã lưu"
          style={{ width: 240 }}
          value={undefined}
          options={savedViews.map((view) => ({ label: view.name, value: view.id }))}
          onChange={applySavedView}
          notFoundContent="Chưa có bộ lọc đã lưu"
        />
        <Button onClick={() => setSaveModalOpen(true)}>Lưu view hiện tại</Button>
        {savedViews.length > 0 ? (
          <Select
            placeholder="Xóa view"
            style={{ width: 180 }}
            value={undefined}
            options={savedViews.map((view) => ({ label: view.name, value: view.id }))}
            onChange={deleteSavedView}
          />
        ) : null}
      </Space>
      <Segmented
        value={smartView}
        onChange={(value) => {
          setSmartView(String(value));
          setPage(1);
          setSelectedRowKeys([]);
        }}
        style={{ marginBottom: 16 }}
        options={[
          { label: 'All Leads', value: 'all' },
          { label: 'Hot Leads', value: 'hot' },
          { label: 'Zalo-ready', value: 'zalo' },
          { label: 'Need Review', value: 'review' },
          { label: 'Low Quality', value: 'low' },
        ]}
      />
      <LeadsFilters onFilterChange={handleFilterChange} keywords={keywords} />
      <Modal
        title="Lưu saved view"
        open={saveModalOpen}
        onOk={handleSaveView}
        onCancel={() => setSaveModalOpen(false)}
        okText="Lưu"
        cancelText="Hủy"
      >
        <Input
          placeholder="VD: Cafe Cần Thơ - Hot Leads"
          value={viewName}
          onChange={(event) => setViewName(event.target.value)}
          onPressEnter={handleSaveView}
        />
      </Modal>
      <LeadsTable
        leads={leads}
        loading={isLoading}
        pagination={pagination}
        onPageChange={handlePageChange}
        selectedRowKeys={selectedRowKeys}
        onSelectChange={setSelectedRowKeys}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortChange={handleSortChange}
      />
    </div>
  );
}
