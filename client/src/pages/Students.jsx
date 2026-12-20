import { useState } from 'react';
import api, { errMsg } from '../api';
import ResourcePage from '../components/ResourcePage';
import Alert from '../components/Alert';

const SAMPLE = `rollNo,name,branch,semester,email,subjectCodes
23EC051,Asha Rao,ECE,5,asha@example.com,EC301;EC302
23CS051,Vivek Jain,CSE,5,,CS301;CS302`;

/** tiny CSV parser – no quoted commas needed for this data */
function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const keys = head.split(',').map((k) => k.trim());
  return lines
    .filter((l) => l.trim())
    .map((line) => {
      const vals = line.split(',').map((v) => v.trim());
      const row = Object.fromEntries(keys.map((k, i) => [k, vals[i] ?? '']));
      row.semester = Number(row.semester);
      row.subjectCodes = (row.subjectCodes || '').split(/[;|]/).map((c) => c.trim()).filter(Boolean);
      if (!row.email) delete row.email;
      return row;
    });
}

export default function Students() {
  const [filter, setFilter] = useState({ q: '', branch: '' });
  const [csv, setCsv] = useState('');
  const [importMsg, setImportMsg] = useState({});
  const [tick, setTick] = useState(0);

  const doImport = async () => {
    setImportMsg({});
    try {
      const { data } = await api.post('/students/bulk', { students: parseCsv(csv) });
      setImportMsg({
        ok: `Created ${data.created}, updated ${data.updated}.`,
        error: data.errors.length ? data.errors.map((e) => `Row ${e.row} (${e.rollNo}): ${e.message}`).join(' | ') : '',
      });
      setTick((t) => t + 1);
    } catch (err) {
      setImportMsg({ error: errMsg(err) });
    }
  };

  return (
    <>
      <h1>Students</h1>
      <section className="card">
        <h2>Bulk import (CSV)</h2>
        <p className="muted">
          Columns: rollNo, name, branch, semester, email, subjectCodes (separate codes with ;). Existing roll numbers are updated. Each student gets a login: username and first password = roll number.
        </p>
        <textarea rows={5} value={csv} placeholder={SAMPLE} onChange={(e) => setCsv(e.target.value)} />
        <div className="form-actions">
          <button className="btn" onClick={doImport} disabled={!csv.trim()}>
            Import
          </button>
          <button className="btn ghost" onClick={() => setCsv(SAMPLE)}>
            Load sample
          </button>
        </div>
        <Alert type="success">{importMsg.ok}</Alert>
        <Alert>{importMsg.error}</Alert>
      </section>

      <div className="filters">
        <input placeholder="Search roll no / name" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
        <input placeholder="Branch" value={filter.branch} onChange={(e) => setFilter({ ...filter, branch: e.target.value })} />
      </div>

      <ResourcePage
        key={tick}
        title="Student list"
        endpoint="/students"
        params={filter}
        fields={[
          { name: 'rollNo', label: 'Roll no', required: true },
          { name: 'name', label: 'Name', required: true },
          { name: 'branch', label: 'Branch', required: true },
          { name: 'semester', label: 'Sem', type: 'number', min: 1, required: true },
          { name: 'email', label: 'Email', type: 'email' },
          {
            name: 'subjectCodes',
            label: 'Subject codes (comma separated)',
            placeholder: 'EC301, EC302',
            toForm: (r) => r.subjects.map((s) => s.code).join(', '),
            fromForm: (v) => String(v || '').split(/[,;]/).map((c) => c.trim()).filter(Boolean),
          },
        ]}
        columns={[
          { label: 'Roll no', render: (r) => r.rollNo },
          { label: 'Name', render: (r) => r.name },
          { label: 'Branch', render: (r) => r.branch },
          { label: 'Sem', render: (r) => r.semester },
          { label: 'Subjects', render: (r) => r.subjects.map((s) => s.code).join(', ') },
        ]}
      />
    </>
  );
}
