import PageHeader from '../../components/PageHeader';
import ProfileCard from './ProfileCard';
import TierInfo from './TierInfo';
import ApiKeysTable from './ApiKeysTable';

export default function Settings() {
  return (
    <div>
      <PageHeader title="Cài đặt" description="Quản lý thông tin tài khoản và API keys" />
      <ProfileCard />
      <TierInfo />
      <ApiKeysTable />
    </div>
  );
}
