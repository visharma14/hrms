import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { employeeAPI, leaveAPI, attendanceAPI } from '../services/api';
import { formatDate, formatCurrency } from '../utils/helpers';
import Avatar from '../components/common/Avatar';
import { TableLoader } from '../components/common/LoadingSpinner';
import {
  HiOutlineUser, HiOutlineClock, HiOutlineCalendar,
  HiOutlineBriefcase, HiOutlineOfficeBuilding, HiOutlinePhone,
  HiOutlineMail, HiOutlineLocationMarker, HiOutlineIdentification,
  HiOutlineCreditCard, HiOutlineShieldCheck, HiOutlinePencil,
  HiOutlineCheck, HiOutlineX
} from 'react-icons/hi';

// Fields the employee is allowed to edit (mirrors backend SELF_EDITABLE_FIELDS)
const EDITABLE_FIELDS = {
  gender: {
    label: 'Gender', type: 'select',
    options: [['male', 'Male'], ['female', 'Female'], ['other', 'Other']]
  },
  blood_group: { label: 'Blood Group', type: 'text' },
  marital_status: {
    label: 'Marital Status', type: 'select',
    options: [['single', 'Single'], ['married', 'Married'], ['divorced', 'Divorced'], ['widowed', 'Widowed']]
  },
  phone: { label: 'Phone', type: 'text' },
  address: { label: 'Address', type: 'textarea' },
  city: { label: 'City', type: 'text' },
  state: { label: 'State', type: 'text' },
  pincode: { label: 'Pincode', type: 'text' },
  pan_number: { label: 'PAN Number', type: 'text' },
  emergency_contact_name: { label: 'Contact Name', type: 'text' },
  emergency_contact_relation: { label: 'Relationship', type: 'text' },
  emergency_contact_phone: { label: 'Phone', type: 'text' },
};

const LockedField = ({ label, value, icon: Icon }) => (
  <div className="flex items-start gap-3 py-2.5 border-b border-gray-100 last:border-0">
    {Icon && <Icon className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />}
    <div className="flex-1 min-w-0">
      <p className="text-xs text-gray-400">{label}</p>
      <p className="text-sm font-medium text-gray-800 mt-0.5 break-words">{value || <span className="text-gray-300 italic text-xs">Not provided</span>}</p>
    </div>
    <span className="text-[10px] uppercase tracking-wide text-gray-300 border border-gray-200 rounded px-1.5 py-0.5">Locked</span>
  </div>
);

const EditInput = ({ name, value, config, onChange }) => (
  <div className="py-2.5 border-b border-gray-100 last:border-0">
    <label className="block text-xs text-gray-400 mb-1">{config.label}</label>
    {config.type === 'textarea' ? (
      <textarea name={name} value={value || ''} onChange={onChange} rows={2}
        className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none" />
    ) : config.type === 'select' ? (
      <select name={name} value={value || ''} onChange={onChange}
        className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 bg-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none">
        <option value="">Select</option>
        {config.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    ) : (
      <input name={name} type="text" value={value || ''} onChange={onChange}
        className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none" />
    )}
  </div>
);

const Section = ({ title, children }) => (
  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
    <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
      <h3 className="font-semibold text-gray-800 text-sm">{title}</h3>
    </div>
    <div className="px-4 py-1">{children}</div>
  </div>
);

export default function MyProfile() {
  const { user } = useAuth();
  const [emp, setEmp] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [balance, setBalance] = useState([]);
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('profile');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});

  useEffect(() => {
    if (!user?.employee_id) { setLoading(false); return; }
    const load = async () => {
      try {
        const { data } = await employeeAPI.getOne(user.employee_id);
        setEmp(data.data);
      } catch {}
      try {
        const [l, b] = await Promise.all([
          leaveAPI.getAll({ employee_id: user.employee_id, limit: 20 }),
          leaveAPI.getBalance(user.employee_id),
        ]);
        setLeaves(l.data.data?.leaves || l.data.data || []);
        setBalance(b.data.data || []);
      } catch {}
      try {
        const { data } = await attendanceAPI.getEmployeeHistory(user.employee_id, { limit: 20 });
        setAttendance(data.data);
      } catch {}
      setLoading(false);
    };
    load();
  }, [user]);

  const startEdit = () => {
    const initial = {};
    Object.keys(EDITABLE_FIELDS).forEach(k => { initial[k] = emp[k] ?? ''; });
    setForm(initial);
    setEditing(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const cancelEdit = () => {
    setForm({});
    setEditing(false);
  };

  const save = async () => {
    setSaving(true);
    try {
      const fd = new FormData();
      Object.keys(EDITABLE_FIELDS).forEach(k => {
        if (form[k] !== (emp[k] ?? '')) fd.append(k, form[k] ?? '');
      });
      if ([...fd.keys()].length === 0) {
        setEditing(false);
        setSaving(false);
        return;
      }
      const { data } = await employeeAPI.selfUpdate(user.employee_id, fd);
      setEmp(data.data);
      toast.success('Profile updated successfully');
      setEditing(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" /></div>;

  if (!user?.employee_id) return (
    <div className="flex flex-col items-center justify-center py-20 gap-3">
      <HiOutlineUser className="w-16 h-16 text-gray-300" />
      <p className="text-gray-500">No employee profile linked to your account.</p>
      <p className="text-xs text-gray-400">Contact your HR administrator.</p>
    </div>
  );

  const TABS = [
    { id: 'profile',    label: 'Profile',    icon: HiOutlineUser },
    { id: 'attendance', label: 'Attendance', icon: HiOutlineClock },
    { id: 'leaves',     label: 'Leaves',     icon: HiOutlineCalendar },
  ];

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Profile Header card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-5">
        <div className="flex-shrink-0">
          <Avatar name={`${emp?.first_name} ${emp?.last_name}`} src={emp?.photo ? `/uploads/${emp.photo}` : null} size="lg" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold text-gray-900">{emp?.first_name} {emp?.last_name}</h2>
          <p className="text-sm text-gray-500">{emp?.designation_title} · {emp?.department_name}</p>
          <p className="text-xs text-gray-400 mt-1 font-mono">{emp?.employee_code}</p>
        </div>
        <div className="text-right">
          <span className={`badge ${emp?.employment_status === 'active' ? 'badge-green' : 'badge-gray'}`}>
            {emp?.employment_status}
          </span>
          <p className="text-xs text-gray-400 mt-2">Joined {formatDate(emp?.date_of_joining)}</p>
        </div>
      </div>

      {/* Edit action bar */}
      <div className="flex items-center justify-between bg-white rounded-xl border border-gray-200 px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <HiOutlineShieldCheck className="w-4 h-4 text-gray-400" />
          {editing
            ? 'Update your details below. Locked fields can only be changed by HR.'
            : 'You can update your personal & emergency contact details. Other fields are locked.'}
        </div>
        {!editing ? (
          <button onClick={startEdit}
            className="flex items-center gap-1.5 bg-primary-600 text-white text-sm font-medium px-3.5 py-2 rounded-lg hover:bg-primary-700 transition-colors">
            <HiOutlinePencil className="w-4 h-4" /> Edit Profile
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button onClick={cancelEdit} disabled={saving}
              className="flex items-center gap-1.5 border border-gray-300 text-gray-600 text-sm font-medium px-3.5 py-2 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50">
              <HiOutlineX className="w-4 h-4" /> Cancel
            </button>
            <button onClick={save} disabled={saving}
              className="flex items-center gap-1.5 bg-green-600 text-white text-sm font-medium px-3.5 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50">
              {saving ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <HiOutlineCheck className="w-4 h-4" />}
              Save
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 p-1 flex gap-1">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors
              ${tab === t.id ? 'bg-primary-600 text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}>
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      {/* Profile Tab */}
      {tab === 'profile' && emp && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Section title="Personal Information">
            {editing ? (
              <>
                <LockedField label="Full Name" value={`${emp.first_name} ${emp.last_name}`} icon={HiOutlineUser} />
                <LockedField label="Date of Birth" value={formatDate(emp.date_of_birth)} icon={HiOutlineIdentification} />
                {Object.keys(EDITABLE_FIELDS).filter(k => ['gender', 'blood_group', 'marital_status', 'phone', 'address', 'city', 'state', 'pincode'].includes(k)).map(k => (
                  <EditInput key={k} name={k} value={form[k]} config={EDITABLE_FIELDS[k]} onChange={handleChange} />
                ))}
              </>
            ) : (
              <>
                <LockedField label="Full Name" value={`${emp.first_name} ${emp.last_name}`} icon={HiOutlineUser} />
                <LockedField label="Date of Birth" value={formatDate(emp.date_of_birth)} icon={HiOutlineIdentification} />
                <LockedField label="Gender" value={emp.gender} icon={HiOutlineUser} />
                <LockedField label="Blood Group" value={emp.blood_group} icon={HiOutlineIdentification} />
                <LockedField label="Marital Status" value={emp.marital_status} icon={HiOutlineUser} />
                <LockedField label="Phone" value={emp.phone} icon={HiOutlinePhone} />
                <LockedField label="Address" value={emp.address} icon={HiOutlineLocationMarker} />
                <LockedField label="City / State / Pincode" value={[emp.city, emp.state, emp.pincode].filter(Boolean).join(', ') || null} icon={HiOutlineLocationMarker} />
              </>
            )}
          </Section>

          <Section title="Employment Details">
            <LockedField label="Employee Code" value={emp.employee_code} icon={HiOutlineIdentification} />
            <LockedField label="Work Email" value={emp.email} icon={HiOutlineMail} />
            <LockedField label="Department" value={emp.department_name} icon={HiOutlineOfficeBuilding} />
            <LockedField label="Designation" value={emp.designation_title} icon={HiOutlineBriefcase} />
            <LockedField label="Employment Type" value={emp.employment_type} icon={HiOutlineBriefcase} />
            <LockedField label="Date of Joining" value={formatDate(emp.date_of_joining)} icon={HiOutlineCalendar} />
            <LockedField label="Reporting Manager" value={emp.manager_name} icon={HiOutlineUser} />
          </Section>

          <Section title="Bank & Statutory Details">
            {editing ? (
              <EditInput name="pan_number" value={form.pan_number} config={EDITABLE_FIELDS.pan_number} onChange={handleChange} />
            ) : (
              <LockedField label="PAN Number" value={emp.pan_number} icon={HiOutlineIdentification} />
            )}
            <LockedField label="PF Number" value={emp.pf_number} icon={HiOutlineShieldCheck} />
            <LockedField label="ESI Number" value={emp.esi_number} icon={HiOutlineShieldCheck} />
            <LockedField label="Bank Name" value={emp.bank_name} icon={HiOutlineCreditCard} />
            <LockedField label="Account Number" value={emp.bank_account_number ? '••••' + emp.bank_account_number.slice(-4) : null} icon={HiOutlineCreditCard} />
            <LockedField label="IFSC Code" value={emp.bank_ifsc} icon={HiOutlineCreditCard} />
          </Section>

          <Section title="Emergency Contact">
            {editing ? (
              <>
                <EditInput name="emergency_contact_name" value={form.emergency_contact_name} config={EDITABLE_FIELDS.emergency_contact_name} onChange={handleChange} />
                <EditInput name="emergency_contact_relation" value={form.emergency_contact_relation} config={EDITABLE_FIELDS.emergency_contact_relation} onChange={handleChange} />
                <EditInput name="emergency_contact_phone" value={form.emergency_contact_phone} config={EDITABLE_FIELDS.emergency_contact_phone} onChange={handleChange} />
              </>
            ) : (
              <>
                <LockedField label="Contact Name" value={emp.emergency_contact_name} icon={HiOutlineUser} />
                <LockedField label="Relationship" value={emp.emergency_contact_relation} icon={HiOutlineUser} />
                <LockedField label="Phone" value={emp.emergency_contact_phone} icon={HiOutlinePhone} />
              </>
            )}
          </Section>
        </div>
      )}

      {/* Attendance Tab */}
      {tab === 'attendance' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {!attendance ? <TableLoader /> : (
            <>
              {/* Stats */}
              {attendance.stats && (
                <div className="grid grid-cols-4 divide-x divide-gray-100 border-b border-gray-100">
                  {[
                    { label: 'Present', value: attendance.stats.present, color: 'text-green-600' },
                    { label: 'Late',    value: attendance.stats.late,    color: 'text-yellow-600' },
                    { label: 'Absent',  value: attendance.stats.absent,  color: 'text-red-500' },
                    { label: 'On Leave',value: attendance.stats.on_leave, color: 'text-purple-600' },
                  ].map(s => (
                    <div key={s.label} className="py-3 text-center">
                      <p className={`text-2xl font-bold ${s.color}`}>{s.value ?? 0}</p>
                      <p className="text-xs text-gray-400">{s.label}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>{['Date','Check In','Check Out','Hours','Status'].map(h => (
                      <th key={h} className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(attendance.records || []).slice(0, 30).map(r => (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5">{formatDate(r.attendance_date)}</td>
                        <td className="px-4 py-2.5 text-gray-600">{r.check_in_time ? new Date(r.check_in_time).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : '—'}</td>
                        <td className="px-4 py-2.5 text-gray-600">{r.check_out_time ? new Date(r.check_out_time).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : '—'}</td>
                        <td className="px-4 py-2.5">{r.work_hours ? `${r.work_hours}h` : '—'}</td>
                        <td className="px-4 py-2.5">
                          <span className={`badge ${r.status === 'present' ? 'badge-green' : r.status === 'late' ? 'badge-yellow' : r.status === 'absent' ? 'badge-red' : 'badge-gray'}`}>
                            {r.status?.replace('_',' ')}
                          </span>
                          {r.is_wfh === 1 && <span className="ml-1 badge badge-blue">WFH</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Leaves Tab */}
      {tab === 'leaves' && (
        <div className="space-y-4">
          {/* Leave balance */}
          {balance.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {balance.map(b => (
                <div key={b.leave_type_id} className="bg-white rounded-xl border border-gray-200 p-3 text-center">
                  <p className="text-2xl font-bold text-primary-600">{b.remaining_days ?? 0}</p>
                  <p className="text-xs text-gray-500 mt-1">{b.leave_type_name}</p>
                  <p className="text-xs text-gray-400">{b.used_days ?? 0} used / {b.allocated_days ?? 0} total</p>
                </div>
              ))}
            </div>
          )}
          {/* Leave history */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800 text-sm">Leave History</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>{['Type','From','To','Days','Status','Reason'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {leaves.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No leave records found</td></tr>
                  ) : leaves.map(l => (
                    <tr key={l.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium">{l.leave_type_name}</td>
                      <td className="px-4 py-2.5 text-gray-600">{formatDate(l.start_date)}</td>
                      <td className="px-4 py-2.5 text-gray-600">{formatDate(l.end_date)}</td>
                      <td className="px-4 py-2.5">{l.total_days}</td>
                      <td className="px-4 py-2.5">
                        <span className={`badge ${l.status === 'approved' ? 'badge-green' : l.status === 'rejected' ? 'badge-red' : l.status === 'pending' ? 'badge-yellow' : 'badge-gray'}`}>
                          {l.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-gray-500 max-w-xs truncate">{l.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
