import React, { FormEvent, useState } from 'react';
import { Battery, BatteryCharging, Headphones, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VRDevice } from '../../types';

const DEVICE_TYPES: VRDevice['type'][] = [
  'Meta Quest 2',
  'Pico Neo 3',
  'Google Cardboard / Mobile AR',
  'Computer Workstation'
];

export const SchoolDashboard: React.FC = () => {
  const {
    vrDevices,
    toggleDeviceStatus,
    registerDevice,
    classrooms,
    studentProfile,
    studentProgress,
    assignments
  } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [device, setDevice] = useState({
    name: '',
    type: DEVICE_TYPES[0],
    serial: '',
    room: '',
    batteryPct: 100
  });
  const [saving, setSaving] = useState(false);
  const availableCount = vrDevices.filter(item => item.status === 'available').length;
  const inUseCount = vrDevices.filter(item => item.status === 'in-use').length;
  const studentCount = classrooms.reduce((sum, item) => sum + item.studentCount, 0);

  const saveDevice = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const saved = await registerDevice(device);
    if (saved) {
      setDevice({ name: '', type: DEVICE_TYPES[0], serial: '', room: '', batteryPct: 100 });
      setShowForm(false);
    }
    setSaving(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <section className="bg-gradient-to-r from-slate-900 via-slate-850 to-amber-950/40 rounded-2xl p-6 sm:p-8 text-white border border-slate-800 shadow-md">
        <p className="text-xs font-semibold text-amber-400 uppercase tracking-wide">School administration</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold">{studentProfile.school || 'School workspace'}</h1>
        <p className="mt-2 text-xs text-slate-300">Live information from your Supabase school workspace.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800">
          <Metric label="Classrooms" value={classrooms.length} />
          <Metric label="Enrolled learners" value={studentCount} />
          <Metric label="Lab results" value={studentProgress.length} />
          <Metric label="Assignments" value={assignments.length} />
        </div>
      </section>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><Headphones className="w-5 h-5 text-amber-500" /> Equipment inventory</h2>
            <p className="mt-1 text-xs text-slate-500">{availableCount} available · {inUseCount} in use · {vrDevices.length} total</p>
          </div>
          <button onClick={() => setShowForm(open => !open)} className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500">
            <Plus className="w-4 h-4" /> {showForm ? 'Cancel' : 'Register equipment'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={saveDevice} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
            <Field label="Device name"><input required value={device.name} onChange={event => setDevice({ ...device, name: event.target.value })} /></Field>
            <Field label="Serial number"><input required value={device.serial} onChange={event => setDevice({ ...device, serial: event.target.value })} /></Field>
            <Field label="Room"><input required value={device.room} onChange={event => setDevice({ ...device, room: event.target.value })} /></Field>
            <Field label="Equipment type">
              <select value={device.type} onChange={event => setDevice({ ...device, type: event.target.value as VRDevice['type'] })}>
                {DEVICE_TYPES.map(type => <option key={type}>{type}</option>)}
              </select>
            </Field>
            <Field label={`Battery: ${device.batteryPct}%`}>
              <input type="range" min="0" max="100" value={device.batteryPct} onChange={event => setDevice({ ...device, batteryPct: Number(event.target.value) })} />
            </Field>
            <button disabled={saving} className="self-end rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Add device'}</button>
          </form>
        )}

        {vrDevices.length === 0 ? (
          <EmptyState>No equipment registered yet. Add the school’s headsets and workstations to begin tracking them.</EmptyState>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vrDevices.map(item => (
              <article key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{item.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">{item.type} · {item.serial}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.room}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-semibold uppercase">{item.status}</span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {item.status === 'charging' ? <BatteryCharging className="w-4 h-4" /> : <Battery className="w-4 h-4" />}
                    {item.batteryPct}%
                  </span>
                  <button onClick={() => toggleDeviceStatus(item.id)} className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold">Update status</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

const Metric = ({ label, value }: { label: string; value: number }) => (
  <div><div className="text-2xl font-bold font-mono">{value}</div><div className="text-xs text-slate-400">{label}</div></div>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
    {label}
    <div className="mt-1 [&_input:not([type=range])]:w-full [&_input:not([type=range])]:rounded-lg [&_input:not([type=range])]:border [&_input:not([type=range])]:border-slate-300 dark:[&_input:not([type=range])]:border-slate-700 [&_input:not([type=range])]:bg-transparent [&_input:not([type=range])]:px-3 [&_input:not([type=range])]:py-2 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-slate-300 dark:[&_select]:border-slate-700 [&_select]:bg-white dark:[&_select]:bg-slate-800 [&_select]:text-slate-900 dark:[&_select]:text-white [&_select]:px-3 [&_select]:py-2">
      {children}
    </div>
  </label>
);

const EmptyState = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">{children}</p>
);
