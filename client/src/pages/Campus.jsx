import { useEffect, useState } from 'react';
import api from '../api';
import ResourcePage from '../components/ResourcePage';

export default function Campus() {
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api.get('/buildings').then((r) => setBuildings(r.data));
    api.get('/floors').then((r) => setFloors(r.data));
  }, [tick]);
  const refresh = () => setTick((t) => t + 1);

  return (
    <>
      <h1>Buildings & Halls</h1>
      <ResourcePage
        title="Buildings"
        endpoint="/buildings"
        onChanged={refresh}
        fields={[
          { name: 'name', label: 'Name', required: true },
          { name: 'code', label: 'Code', required: true, placeholder: 'ALB' },
        ]}
        columns={[
          { label: 'Code', render: (r) => r.code },
          { label: 'Name', render: (r) => r.name },
        ]}
      />
      <ResourcePage
        key={`f${tick}`}
        title="Floors"
        endpoint="/floors"
        onChanged={refresh}
        fields={[
          { name: 'building', label: 'Building', type: 'select', required: true, options: buildings.map((b) => ({ value: b._id, label: b.code })), toForm: (r) => r.building?._id },
          { name: 'number', label: 'Floor no.', type: 'number', min: 0, required: true },
          { name: 'name', label: 'Label', placeholder: 'Ground Floor' },
        ]}
        columns={[
          { label: 'Building', render: (r) => r.building?.code },
          { label: 'Floor', render: (r) => r.number },
          { label: 'Label', render: (r) => r.name },
        ]}
      />
      <ResourcePage
        key={`h${tick}`}
        title="Examination halls"
        endpoint="/halls"
        emptyRow={{ isActive: true }}
        fields={[
          {
            name: 'floor',
            label: 'Floor',
            type: 'select',
            required: true,
            options: floors.map((f) => ({ value: f._id, label: `${f.building?.code} – ${f.name || `Floor ${f.number}`}` })),
            toForm: (r) => r.floor?._id,
          },
          { name: 'name', label: 'Hall name', required: true },
          { name: 'rows', label: 'Rows', type: 'number', min: 1, required: true },
          { name: 'cols', label: 'Seats per row', type: 'number', min: 1, required: true },
          { name: 'isActive', label: 'Active', type: 'checkbox' },
        ]}
        columns={[
          { label: 'Hall', render: (r) => r.name },
          { label: 'Building', render: (r) => r.building?.code },
          { label: 'Floor', render: (r) => r.floor?.name || r.floor?.number },
          { label: 'Layout', render: (r) => `${r.rows} × ${r.cols}` },
          { label: 'Capacity', render: (r) => r.rows * r.cols },
          { label: 'Status', render: (r) => (r.isActive ? 'Active' : <span className="muted">Inactive</span>) },
        ]}
      />
    </>
  );
}
