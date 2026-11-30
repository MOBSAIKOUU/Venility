import { useAuth } from '../../auth/AuthProvider';
import RecordManager from '../../components/RecordManager';
import OrganizationForm from './OrganizationForm';
import {
  listOrganizations,
  createOrganization,
  saveOrganization,
  archiveOrganization,
  deleteOrganization,
} from './organizationService';
import { canCreateOrganization } from '../../shared/validation';

export default function OrganizationSection() {
  const { profile } = useAuth();
  return (
    <RecordManager
      title="Organizations"
      subtitle={
        profile.role === 'officer'
          ? 'A home for your campus community. Each officer manages one organization.'
          : 'Manage campus organizations and their information.'
      }
      load={() => listOrganizations(profile)}
      dependencies={[profile.role, profile.organizationId]}
      create={(values) => createOrganization(values, profile)}
      save={saveOrganization}
      archive={profile.role === 'admin' ? archiveOrganization : null}
      remove={profile.role === 'admin' ? deleteOrganization : null}
      editable
      canCreate={canCreateOrganization(profile)}
      Form={OrganizationForm}
      columns={[
        { label: 'Category', render: (record) => record.category || '—' },
        { label: 'Adviser', render: (record) => record.adviserName || '—' },
        { label: 'President', render: (record) => record.presidentName || '—' },
      ]}
    />
  );
}
