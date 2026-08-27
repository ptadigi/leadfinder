import { useState, useEffect } from 'react';
import { Input, Select, Space, Segmented } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useDebounce } from '../../hooks/useDebounce';
import type { LeadQualityLabel, PhoneType } from '../../types/lead';

interface Props {
  onFilterChange: (filters: {
    search: string;
    keyword: string;
    hasPhone: boolean;
    hasEmail: boolean;
    qualityLabel: LeadQualityLabel | '';
    phoneType: PhoneType | '';
  }) => void;
  keywords: string[];
}

export default function LeadsFilters({ onFilterChange, keywords }: Props) {
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = useState('all');
  const [qualityLabel, setQualityLabel] = useState<LeadQualityLabel | ''>('');
  const [phoneType, setPhoneType] = useState<PhoneType | ''>('');
  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    onFilterChange({
      search: debouncedSearch,
      keyword,
      hasPhone: filter === 'phone',
      hasEmail: filter === 'email',
      qualityLabel,
      phoneType,
    });
  }, [debouncedSearch, keyword, filter, qualityLabel, phoneType, onFilterChange]);

  return (
    <Space wrap style={{ marginBottom: 16 }}>
      <Input
        placeholder="Tìm tên, địa chỉ, SĐT, email..."
        prefix={<SearchOutlined />}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: 280 }}
        allowClear
      />
      <Select
        placeholder="Lọc theo từ khóa scrape"
        allowClear
        value={keyword || undefined}
        style={{ width: 210 }}
        options={keywords.map(k => ({ label: k, value: k }))}
        onChange={(val) => setKeyword(val || '')}
      />
      <Select
        placeholder="Lead Quality"
        allowClear
        value={qualityLabel || undefined}
        style={{ width: 170 }}
        options={[
          { label: 'Hot Lead', value: 'Hot Lead' },
          { label: 'Good Lead', value: 'Good Lead' },
          { label: 'Need Review', value: 'Need Review' },
          { label: 'Low Quality', value: 'Low Quality' },
        ]}
        onChange={(val) => setQualityLabel((val || '') as LeadQualityLabel | '')}
      />
      <Select
        placeholder="Loại SĐT"
        allowClear
        value={phoneType || undefined}
        style={{ width: 150 }}
        options={[
          { label: 'Mobile', value: 'mobile' },
          { label: 'Landline', value: 'landline' },
          { label: 'Hotline', value: 'hotline' },
          { label: 'Missing', value: 'missing' },
          { label: 'Invalid', value: 'invalid' },
        ]}
        onChange={(val) => setPhoneType((val || '') as PhoneType | '')}
      />
      <Segmented
        options={[
          { label: 'Tất cả', value: 'all' },
          { label: 'Có SĐT', value: 'phone' },
          { label: 'Có Email', value: 'email' },
        ]}
        value={filter}
        onChange={(value) => setFilter(String(value))}
      />
    </Space>
  );
}
