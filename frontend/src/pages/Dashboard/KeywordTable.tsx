import { Table, Tag } from 'antd';
import { useStats } from '../../hooks/queries/useStats';
import { formatNumber } from '../../utils/format';

export default function KeywordTable() {
  const { data, isLoading } = useStats();

  const columns = [
    {
      title: 'Từ khóa',
      dataIndex: 'keyword',
      key: 'keyword',
      render: (text: string) => <Tag color="red">{text}</Tag>,
    },
    {
      title: 'Tổng leads',
      dataIndex: 'total',
      key: 'total',
      sorter: (a: any, b: any) => (a.total || 0) - (b.total || 0),
      render: (val: number) => formatNumber(val || 0),
    },
    {
      title: 'Có SĐT',
      dataIndex: 'withPhone',
      key: 'withPhone',
      render: (val: number) => formatNumber(val || 0),
    },
    {
      title: 'Có Email',
      dataIndex: 'withEmail',
      key: 'withEmail',
      render: (val: number) => formatNumber(val || 0),
    },
  ];

  return (
    <Table
      columns={columns}
      dataSource={data?.byKeyword || []}
      loading={isLoading}
      rowKey={(r: any) => r.keyword}
      pagination={{ pageSize: 10, showSizeChanger: false }}
      size="middle"
    />
  );
}
