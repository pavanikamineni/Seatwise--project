import ResourcePage from '../components/ResourcePage';

export default function Subjects() {
  return (
    <>
      <h1>Subjects</h1>
      <ResourcePage
        title="Subjects"
        endpoint="/subjects"
        fields={[
          { name: 'code', label: 'Code', required: true, placeholder: 'EC301' },
          { name: 'name', label: 'Name', required: true },
          { name: 'branch', label: 'Branch', required: true, placeholder: 'ECE' },
          { name: 'semester', label: 'Semester', type: 'number', min: 1, required: true },
        ]}
        columns={[
          { label: 'Code', render: (r) => r.code },
          { label: 'Name', render: (r) => r.name },
          { label: 'Branch', render: (r) => r.branch },
          { label: 'Sem', render: (r) => r.semester },
        ]}
      />
    </>
  );
}
