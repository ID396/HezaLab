/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Plus,
  Sparkles,
  Search,
  X
} from 'lucide-react';

export const TeacherDashboard: React.FC = () => {
  const {
    classrooms,
    assignments,
    studentProgress,
    experiments,
    createAssignment,
    createClassroom,
    getClassroomInviteCode,
    studentProfile,
    showToast,
    updateProgressFeedback
  } = useApp();

  const [selectedClassId, setSelectedClassId] = useState<string>(classrooms[0]?.id ?? '');
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [showClassForm, setShowClassForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [classForm, setClassForm] = useState({ name: '', grade: 'Senior 4', subject: 'physics' as const });
  const [inviteCode, setInviteCode] = useState<{ classroomId: string; code: string } | null>(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [savingFeedbackId, setSavingFeedbackId] = useState<string>('');

  // Form state for new assignment
  const [assignForm, setAssignForm] = useState({
    title: '',
    classroomId: classrooms[0]?.id ?? '',
    experimentId: experiments[0].id,
    dueDate: new Date().toISOString().slice(0, 10),
    instructions: '',
    assignedCount: 36
  });

  useEffect(() => {
    if ((!selectedClassId || !classrooms.some(c => c.id === selectedClassId)) && classrooms[0]) {
      setSelectedClassId(classrooms[0].id);
    }
  }, [classrooms, selectedClassId]);

  const activeClass = classrooms.find(c => c.id === selectedClassId);
  const selectedRecords = activeClass?.memberStudentIds
    ? studentProgress.filter(record => activeClass.memberStudentIds!.includes(record.studentId))
    : [];
  const selectedAssignments = assignments.filter(assignment => assignment.classroomId === selectedClassId);

  // Aggregated teacher stats
  const totalStudents = classrooms.reduce((acc, c) => acc + c.studentCount, 0);
  const overallAvg = Math.round(
    selectedRecords.length
      ? selectedRecords.reduce((acc, record) => acc + record.score, 0) / selectedRecords.length
      : 0
  );
  const labsWithResults = new Set(selectedRecords.map(record => record.experimentId)).size;
  const coveragePct = experiments.length ? Math.round((labsWithResults / experiments.length) * 100) : 0;

  const handleOpenAssignModal = () => {
    if (!activeClass) {
      showToast('Create a classroom before publishing an assignment.', 'info');
      return;
    }
    setAssignForm({
      title: `Lab Assignment: ${experiments[0].title}`,
      classroomId: selectedClassId,
      experimentId: experiments[0].id,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      instructions: 'Complete procedural simulation, log at least 4 observation points, and achieve ≥80% on the assessment.',
      assignedCount: activeClass?.studentCount ?? 0
    });
    setShowAssignModal(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.title.trim()) return;

    void createAssignment({
      title: assignForm.title,
      classroomId: assignForm.classroomId,
      experimentId: assignForm.experimentId,
      dueDate: assignForm.dueDate,
      instructions: assignForm.instructions,
      assignedCount: assignForm.assignedCount
    }).then(created => {
      if (created) setShowAssignModal(false);
    });
  };

  const handleCreateClassroom = async (event: React.FormEvent) => {
    event.preventDefault();
    const created = await createClassroom(classForm);
    if (created) {
      setClassForm({ name: '', grade: 'Senior 4', subject: 'physics' });
      setShowClassForm(false);
    }
  };

  const showInvite = async (classroomId: string) => {
    try {
      const code = await getClassroomInviteCode(classroomId);
      setInviteCode({ classroomId, code });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not load classroom invite.', 'warning');
    }
  };

  // Filtered student progress records
  const filteredRecords = selectedRecords.filter(rec =>
    rec.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    rec.experimentTitle.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const exportProgress = () => {
    const escapeCsv = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const rows = [
      ['Student', 'Experiment', 'Subject', 'Date', 'Score', 'Observations'],
      ...filteredRecords.map(record => [
        record.studentName,
        record.experimentTitle,
        record.subject,
        record.completedAt,
        record.score,
        record.observations
      ])
    ];
    const csv = rows.map(row => row.map(escapeCsv).join(',')).join('\r\n');
    const objectUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'hezalab-student-progress.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Teacher Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white border border-slate-800 shadow-md">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wide">
              Faculty Science Portal · REB Curriculum Manager
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Teacher Dashboard: {studentProfile.name || 'Teacher'}
            </h1>
            <p className="text-xs text-slate-300">
              {studentProfile.school || 'School not set'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowClassForm(show => !show)}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{showClassForm ? 'Cancel' : 'Create Classroom'}</span>
            </button>
            <button
              onClick={handleOpenAssignModal}
              disabled={!classrooms.length}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Assign New Lab Practical</span>
            </button>
          </div>
        </div>

        {/* Global Classroom Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80">
          <div>
            <div className="text-2xl font-bold font-mono text-white">{totalStudents}</div>
            <div className="text-xs text-slate-400">Total Enrolled Students</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-indigo-400">{classrooms.length}</div>
            <div className="text-xs text-slate-400">Active Classrooms</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-emerald-400">{overallAvg}%</div>
            <div className="text-xs text-slate-400">Class Average Score</div>
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-teal-400">
            {selectedAssignments.length
              ? Math.round(selectedAssignments.reduce((sum, item) => sum + item.completedCount / Math.max(item.assignedCount, 1), 0) / selectedAssignments.length * 100)
                : 0}%
            </div>
            <div className="text-xs text-slate-400">Assignment Completion</div>
          </div>
        </div>

        {showClassForm && (
          <form onSubmit={handleCreateClassroom} className="mt-6 grid gap-3 sm:grid-cols-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Classroom name
              <input required value={classForm.name} onChange={event => setClassForm({ ...classForm, name: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-slate-900 dark:text-white" />
            </label>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Grade
              <input required value={classForm.grade} onChange={event => setClassForm({ ...classForm, grade: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-slate-900 dark:text-white" />
            </label>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Subject
              <select value={classForm.subject} onChange={event => setClassForm({ ...classForm, subject: event.target.value as typeof classForm.subject })} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white">
                <option value="physics">Physics</option>
                <option value="chemistry">Chemistry</option>
                <option value="biology">Biology</option>
              </select>
            </label>
            <button type="submit" className="self-end rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white">Save classroom</button>
          </form>
        )}
      </div>

      {/* Classroom Selection Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <span className="text-xs font-semibold text-slate-500 uppercase mr-2">Select Class:</span>
        {classrooms.map(cls => (
          <button
            key={cls.id}
            onClick={() => setSelectedClassId(cls.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-2 border ${
              selectedClassId === cls.id
                ? 'bg-indigo-600 text-white border-transparent shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            <span>{cls.name}</span>
            <span className="text-[10px] opacity-75 font-mono">({cls.studentCount} students)</span>
          </button>
        ))}
        {classrooms.length === 0 && <p className="text-sm text-slate-500">Create your first classroom to share an invite code and assign practicals.</p>}
      </div>
      {activeClass && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Student enrollment:</span>
          <button onClick={() => void showInvite(activeClass.id)} className="rounded-lg border border-indigo-200 dark:border-indigo-800 px-3 py-1.5 font-semibold text-indigo-700 dark:text-indigo-300">
            Show invite code
          </button>
          {inviteCode?.classroomId === activeClass.id && (
            <code className="rounded bg-slate-100 dark:bg-slate-800 px-3 py-1.5 font-mono font-bold tracking-widest">{inviteCode.code}</code>
          )}
          <span className="text-slate-500">Share this code with your students.</span>
        </div>
      )}

      {/* Classroom Details & Active Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column (7 cols): Classroom Assignments & Student Submissions */}
        <div className="lg:col-span-7 space-y-6">
          {/* Active Assignments for this Class */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Class Lab Assignments
                </h2>
                <p className="text-xs text-slate-500">
                Target deadlines and progress for {activeClass?.name ?? 'your classroom'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {assignments
                .filter(a => a.classroomId === selectedClassId)
                .map(asg => {
                  const pct = asg.assignedCount > 0
                    ? Math.min(100, Math.round((asg.completedCount / asg.assignedCount) * 100))
                    : 0;
                  return (
                    <div
                      key={asg.id}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {asg.title}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">{asg.instructions}</p>
                        </div>
                        <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                          Due {asg.dueDate}
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono text-slate-500">
                          <span>Submissions</span>
                          <span>
                            {asg.completedCount}/{asg.assignedCount} students ({pct}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              {assignments.filter(assignment => assignment.classroomId === selectedClassId).length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500">
                  No assignments for this classroom yet.
                </p>
              )}
            </div>
          </div>

          {/* Student Observations & Feedback Notebook */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Student Laboratory Observations
                </h2>
                <p className="text-xs text-slate-500">
                  Review student notebook records and provide practical feedback
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search student or lab..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>
              <button onClick={exportProgress} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                Export CSV
              </button>
            </div>

            <div className="space-y-3">
              {filteredRecords.map(rec => (
                <div
                  key={rec.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{rec.studentName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-teal-600 dark:text-teal-400">{rec.experimentTitle}</span>
                    </div>
                    <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      Score: {rec.score}%
                    </div>
                  </div>

                  <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed font-mono text-[11px]">
                    &ldquo;{rec.observations}&rdquo;
                  </div>

                  {rec.teacherFeedback && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                      Teacher Remark: {rec.teacherFeedback}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <label htmlFor={`feedback-${rec.id}`} className="sr-only">Teacher feedback for {rec.studentName}</label>
                    <input
                      id={`feedback-${rec.id}`}
                      value={feedbackDrafts[rec.id] ?? rec.teacherFeedback ?? ''}
                      onChange={event => setFeedbackDrafts(current => ({ ...current, [rec.id]: event.target.value }))}
                      placeholder="Add teacher feedback"
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingFeedbackId === rec.id}
                      onClick={async () => {
                        setSavingFeedbackId(rec.id);
                        const saved = await updateProgressFeedback(rec.id, feedbackDrafts[rec.id] ?? rec.teacherFeedback ?? '');
                        if (saved) {
                          setFeedbackDrafts(current => {
                            const next = { ...current };
                            delete next[rec.id];
                            return next;
                          });
                        }
                        setSavingFeedbackId('');
                      }}
                      className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white disabled:opacity-50"
                    >
                      {savingFeedbackId === rec.id ? 'Saving…' : 'Save feedback'}
                    </button>
                  </div>
                </div>
              ))}
              {filteredRecords.length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500">
                  No student results match this search yet.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Classroom Metrics & Subject Breakdown */}
        <div className="lg:col-span-5 space-y-6">
          {/* Class Diagnostic Performance */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Classroom Practical Metrics
            </h3>

            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Average Practical Score</span>
                <span className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {overallAvg}%
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Experiments with recorded results</span>
                <span className="text-sm font-bold font-mono text-indigo-600 dark:text-indigo-400">
                  {labsWithResults}/{experiments.length} ({coveragePct}%)
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Simulation safety</span>
                <span className="text-sm font-bold font-mono text-teal-600 dark:text-teal-400">
                  No physical chemicals
                </span>
              </div>
            </div>
          </div>

          {/* Quick Curriculum Alignment Info */}
          <div className="p-5 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-200 dark:border-indigo-900/40 text-xs text-indigo-950 dark:text-indigo-200 space-y-2">
            <span className="font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              REB CBC Competence Standards
            </span>
            <p className="text-[11px] leading-relaxed text-indigo-800 dark:text-indigo-300">
              HezaLab Africa maps every virtual lab practical directly to Rwanda Basic Education Board performance indicators. Student scores can be exported directly for term evaluation reports.
            </p>
          </div>
        </div>
      </div>

      {/* Modal: Assign New Lab Practical */}
      {showAssignModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setShowAssignModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assignment-dialog-title"
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 id="assignment-dialog-title" className="text-base font-bold text-slate-900 dark:text-white">
                Assign Laboratory Practical
              </h3>
              <button
                onClick={() => setShowAssignModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4 pt-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Assignment Title
                </label>
                <input
                  type="text"
                  required
                  value={assignForm.title}
                  onChange={e => setAssignForm({ ...assignForm, title: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Target Classroom
                  </label>
                  <select
                    value={assignForm.classroomId}
                    onChange={e => {
                      const nextId = e.target.value;
                      const nextClass = classrooms.find(c => c.id === nextId);
                      setAssignForm({
                        ...assignForm,
                        classroomId: nextId,
                        assignedCount: nextClass?.studentCount ?? 0
                      });
                    }}
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    {classrooms.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={assignForm.dueDate}
                    onChange={e => setAssignForm({ ...assignForm, dueDate: e.target.value })}
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                  </input>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Lab Investigation
                </label>
                <select
                  value={assignForm.experimentId}
                  onChange={e => setAssignForm({ ...assignForm, experimentId: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  {experiments.map(exp => (
                    <option key={exp.id} value={exp.id}>
                      {exp.title} ({exp.gradeLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Teacher Instructions & Rubric Focus
                </label>
                <textarea
                  rows={3}
                  value={assignForm.instructions}
                  onChange={e => setAssignForm({ ...assignForm, instructions: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-sm"
                >
                  Publish Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
