import { useAuth } from '../../auth/AuthProvider';
import RecordManager from '../../components/RecordManager';
import RoomForm from './RoomForm';
import { listRooms, createRoom, saveRoom, archiveRoom, deleteRoom } from './roomService';

export default function RoomSection() {
  const { profile } = useAuth();
  return (
    <RecordManager
      title="Rooms & facilities"
      subtitle="Find the right space. Date-specific availability is shown with reservations."
      load={listRooms}
      dependencies={[]}
      create={createRoom}
      save={saveRoom}
      archive={archiveRoom}
      remove={profile.role === 'admin' ? deleteRoom : null}
      editable={profile.role === 'admin'}
      Form={RoomForm}
      columns={[
        { label: 'Location', render: (room) => room.building },
        { label: 'Capacity', render: (room) => `${room.capacity} people` },
        { label: 'Equipment', render: (room) => room.equipment.join(', ') || '—' },
      ]}
    />
  );
}
