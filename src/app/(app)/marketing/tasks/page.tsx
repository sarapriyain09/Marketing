'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { asNum, asText, useShowcaseCampaign } from '@/app/(app)/marketing/_components/use-showcase-campaign';

type TaskRow = {
  id: number;
  task_name: string;
  assigned_to: string | null;
  due_date: string | null;
  status: string | null;
};

type SocialRow = {
  id: number;
  post_title: string;
  platform: string | null;
  post_content: string;
  scheduled_date: string | null;
  status: string | null;
};

type PlannerView = 'daily' | 'weekly' | 'monthly' | 'kanban';

type PlannerItem = {
  id: number;
  kind: 'task' | 'social';
  title: string;
  assignee: string | null;
  status: string;
  platform: string | null;
  cta: string | null;
  date: Date;
  due_date: string | null;
  post_content: string;
};

type LaneKey = 'linkedin' | 'social' | 'blog' | 'assets' | 'lead-tracking' | 'tasks';

function dueText(value: string | null) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString();
}

function toDateOnly(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function fromIso(value: string): Date {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? toDateOnly(new Date()) : toDateOnly(d);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const shift = day === 0 ? 6 : day - 1;
  return toDateOnly(new Date(date.getFullYear(), date.getMonth(), date.getDate() - shift));
}

function addDays(date: Date, days: number): Date {
  return toDateOnly(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

function addMonths(date: Date, months: number): Date {
  return toDateOnly(new Date(date.getFullYear(), date.getMonth() + months, date.getDate()));
}

function parseCta(content: string): string | null {
  const match = content.match(/CTA:\s*(.+)$/im);
  return match ? match[1].trim() : null;
}

function parseDayNumber(title: string): number | null {
  const match = title.match(/^\s*day\s*(\d+)\b/i);
  return match ? Number(match[1]) : null;
}

function statusBucket(status: string): 'todo' | 'in-progress' | 'completed' {
  const normalized = status.toLowerCase();
  if (normalized.includes('complete') || normalized.includes('done')) return 'completed';
  if (normalized.includes('progress') || normalized.includes('doing') || normalized.includes('active')) return 'in-progress';
  return 'todo';
}

function platformGroup(value: string | null): 'linkedin' | 'youtube' | 'blog' | 'social' | 'other' {
  const platform = (value || '').trim().toLowerCase();
  if (platform === 'linkedin') return 'linkedin';
  if (platform === 'youtube') return 'youtube';
  if (platform === 'blog') return 'blog';
  if (platform === 'facebook' || platform === 'instagram' || platform === 'x' || platform === 'twitter') return 'social';
  if (!platform) return 'other';
  return 'social';
}

function isLeadTrackingTask(title: string): boolean {
  const normalized = title.toLowerCase();
  return (
    normalized.includes('lead') ||
    normalized.includes('demo') ||
    normalized.includes('form') ||
    normalized.includes('conversion') ||
    normalized.includes('pipeline')
  );
}

function laneForItem(item: PlannerItem): LaneKey {
  if (item.kind === 'social') {
    const group = platformGroup(item.platform);
    if (group === 'linkedin') return 'linkedin';
    if (group === 'blog') return 'blog';
    if (group === 'youtube') return 'assets';
    return 'social';
  }
  return isLeadTrackingTask(item.title) ? 'lead-tracking' : 'tasks';
}

export default function MarketingTasksPage() {
  const { details, showcaseCampaign, loading, error } = useShowcaseCampaign();
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);
  const [updatingSocialId, setUpdatingSocialId] = useState<number | null>(null);
  const [view, setView] = useState<PlannerView>('daily');
  const [focusDate, setFocusDate] = useState<string>(toIsoDate(new Date()));
  const [localError, setLocalError] = useState('');

  const tasks = useMemo(() => {
    const rows = (details?.tasks ?? []) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: asNum(row.id),
      task_name: asText(row.task_name),
      assigned_to: asText(row.assigned_to) || null,
      due_date: asText(row.due_date) || null,
      status: asText(row.status) || null,
    })) as TaskRow[];
  }, [details?.tasks]);

  const socialPosts = useMemo(() => {
    const rows = (details?.social_posts ?? []) as Array<Record<string, unknown>>;
    return rows
      .map((row) => ({
        id: asNum(row.id),
        post_title: asText(row.post_title),
        platform: asText(row.platform) || null,
        post_content: asText(row.post_content),
        scheduled_date: asText(row.scheduled_date) || null,
        status: asText(row.status) || null,
      }))
      .sort((a, b) => a.id - b.id) as SocialRow[];
  }, [details?.social_posts]);

  const baseDate = useMemo(() => {
    const fromCampaign = asText(details?.start_date) || asText(showcaseCampaign?.start_date);
    if (fromCampaign) {
      const parsed = new Date(fromCampaign);
      if (!Number.isNaN(parsed.getTime())) return toDateOnly(parsed);
    }
    return toDateOnly(new Date());
  }, [details?.start_date, showcaseCampaign?.start_date]);

  const allItems = useMemo(() => {
    const taskItems: PlannerItem[] = tasks.map((task) => ({
      id: task.id,
      kind: 'task',
      title: task.task_name,
      assignee: task.assigned_to,
      status: task.status || 'Pending',
      platform: null,
      cta: null,
      date: task.due_date ? fromIso(task.due_date) : baseDate,
      due_date: task.due_date,
      post_content: '',
    }));

    const socialItems: PlannerItem[] = socialPosts.map((post, index) => {
      const dayNumber = parseDayNumber(post.post_title);
      const derivedDate = post.scheduled_date
        ? fromIso(post.scheduled_date)
        : dayNumber
          ? addDays(baseDate, Math.max(0, dayNumber - 1))
          : addDays(baseDate, index);

      return {
        id: post.id,
        kind: 'social',
        title: post.post_title,
        assignee: null,
        status: post.status || 'Planned',
        platform: post.platform,
        cta: parseCta(post.post_content),
        date: derivedDate,
        due_date: post.scheduled_date,
        post_content: post.post_content,
      };
    });

    return [...taskItems, ...socialItems].sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [tasks, socialPosts, baseDate]);

  const selectedDate = useMemo(() => fromIso(focusDate), [focusDate]);

  const visibleItems = useMemo(() => {
    if (view === 'kanban') return allItems;
    if (view === 'daily') {
      return allItems.filter((item) => toIsoDate(item.date) === toIsoDate(selectedDate));
    }
    if (view === 'weekly') {
      const weekStart = startOfWeek(selectedDate);
      const weekEnd = addDays(weekStart, 6);
      return allItems.filter((item) => item.date >= weekStart && item.date <= weekEnd);
    }
    return allItems.filter(
      (item) => item.date.getMonth() === selectedDate.getMonth() && item.date.getFullYear() === selectedDate.getFullYear()
    );
  }, [allItems, selectedDate, view]);

  const doneCount = visibleItems.filter((item) => item.status.toLowerCase().includes('complete')).length;

  const kanbanColumns = useMemo(() => {
    const cols: Record<'todo' | 'in-progress' | 'completed', PlannerItem[]> = {
      todo: [],
      'in-progress': [],
      completed: [],
    };
    for (const item of visibleItems) {
      cols[statusBucket(item.status)].push(item);
    }
    return cols;
  }, [visibleItems]);

  const workflowLanes = useMemo(() => {
    const lanes: Record<LaneKey, PlannerItem[]> = {
      linkedin: [],
      social: [],
      blog: [],
      assets: [],
      'lead-tracking': [],
      tasks: [],
    };
    for (const item of visibleItems) {
      lanes[laneForItem(item)].push(item);
    }
    return lanes;
  }, [visibleItems]);

  const laneMeta: Array<{ key: LaneKey; label: string; description: string }> = [
    { key: 'linkedin', label: 'LinkedIn Lane', description: 'LinkedIn calendar and execution items' },
    { key: 'social', label: 'Social Media Lane', description: 'Facebook, Instagram, and other social items' },
    { key: 'blog', label: 'Blog Content Lane', description: 'Blog publishing calendar and production flow' },
    { key: 'assets', label: 'Content Assets Lane', description: 'YouTube and supporting media assets' },
    { key: 'lead-tracking', label: 'Lead Tracking Lane', description: 'Lead, demo, and conversion-related tasks' },
    { key: 'tasks', label: 'Tasks Lane', description: 'General campaign execution tasks' },
  ];

  const rangeText = useMemo(() => {
    if (view === 'kanban') return 'All items';
    if (view === 'daily') return selectedDate.toLocaleDateString();
    if (view === 'weekly') {
      const weekStart = startOfWeek(selectedDate);
      const weekEnd = addDays(weekStart, 6);
      return `${weekStart.toLocaleDateString()} - ${weekEnd.toLocaleDateString()}`;
    }
    return selectedDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }, [selectedDate, view]);

  function shiftRange(direction: -1 | 1) {
    if (view === 'kanban') return;
    const base = selectedDate;
    if (view === 'daily') setFocusDate(toIsoDate(addDays(base, direction)));
    else if (view === 'weekly') setFocusDate(toIsoDate(addDays(base, direction * 7)));
    else setFocusDate(toIsoDate(addMonths(base, direction)));
  }

  async function markCompleted(task: TaskRow) {
    if (!showcaseCampaign) return;
    setLocalError('');
    setUpdatingTaskId(task.id);
    try {
      const res = await fetch('/api/marketing/campaign-assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: showcaseCampaign.id,
          assetType: 'task',
          assetId: task.id,
          task_name: task.task_name,
          assigned_to: task.assigned_to,
          due_date: task.due_date,
          status: 'Completed',
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Failed to update task');
      }
      window.location.reload();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to update task');
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function markSocialCompleted(item: PlannerItem) {
    if (!showcaseCampaign) return;
    setLocalError('');
    setUpdatingSocialId(item.id);
    try {
      const res = await fetch('/api/marketing/campaign-assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: showcaseCampaign.id,
          assetType: 'social',
          assetId: item.id,
          post_title: item.title,
          platform: item.platform || 'LinkedIn',
          post_content: item.post_content,
          status: 'Completed',
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Failed to update social task');
      }
      window.location.reload();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to update social task');
    } finally {
      setUpdatingSocialId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Campaign Tasks</h1>
        <p className="text-sm text-slate-400 mt-1">
          {showcaseCampaign ? `Tasks and social content plan for ${showcaseCampaign.campaign_name}` : 'Select a campaign from Campaigns page'}
        </p>
      </div>

      {(error || localError) && (
        <div className="rounded-lg border border-rose-700 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error || localError}
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Total ({view})</div>
          <div className="text-2xl font-semibold text-slate-100 mt-1">{loading ? '...' : visibleItems.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Completed ({view})</div>
          <div className="text-2xl font-semibold text-emerald-300 mt-1">{loading ? '...' : doneCount}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Open ({view})</div>
          <div className="text-2xl font-semibold text-amber-300 mt-1">{loading ? '...' : Math.max(0, visibleItems.length - doneCount)}</div>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">Task Planner</h2>
            <p className="text-xs text-slate-400 mt-1">{rangeText}</p>
          </div>
          <Link href="/marketing/campaigns" className="text-xs text-blue-300 hover:text-blue-200">
            Create/edit tasks in Campaigns
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <button onClick={() => setView('daily')} className={`px-3 py-1.5 rounded text-xs ${view === 'daily' ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Daily</button>
          <button onClick={() => setView('weekly')} className={`px-3 py-1.5 rounded text-xs ${view === 'weekly' ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Weekly</button>
          <button onClick={() => setView('monthly')} className={`px-3 py-1.5 rounded text-xs ${view === 'monthly' ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Monthly</button>
          <button onClick={() => setView('kanban')} className={`px-3 py-1.5 rounded text-xs ${view === 'kanban' ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Kanban</button>
          {view !== 'kanban' && (
            <>
              <button onClick={() => shiftRange(-1)} className="px-3 py-1.5 rounded text-xs bg-slate-800 text-slate-200">Prev</button>
              <button onClick={() => shiftRange(1)} className="px-3 py-1.5 rounded text-xs bg-slate-800 text-slate-200">Next</button>
              <input
                type="date"
                value={focusDate}
                onChange={(e) => setFocusDate(e.target.value)}
                className="px-3 py-1.5 rounded text-xs bg-slate-800 border border-slate-700 text-slate-100"
              />
            </>
          )}
        </div>

        {view !== 'kanban' ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {!loading && visibleItems.length === 0 && (
            <div className="xl:col-span-2 rounded border border-slate-700 px-3 py-6 text-center text-sm text-slate-500">
              No items in this {view} view.
            </div>
          )}
          {laneMeta.map((lane) => (
            <div key={lane.key} className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">{lane.label}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">{lane.description}</p>
                </div>
                <span className="text-xs text-slate-300">{workflowLanes[lane.key].length}</span>
              </div>

              <div className="space-y-2">
                {workflowLanes[lane.key].length === 0 && (
                  <div className="rounded border border-slate-700 bg-slate-900/70 px-3 py-3 text-xs text-slate-500">No items</div>
                )}
                {workflowLanes[lane.key].map((item) => {
                  const completed = item.status.toLowerCase().includes('complete');
                  const updating =
                    (item.kind === 'task' && updatingTaskId === item.id) ||
                    (item.kind === 'social' && updatingSocialId === item.id);

                  return (
                    <div key={`${lane.key}-${item.kind}-${item.id}`} className="rounded border border-slate-700 bg-slate-900 px-3 py-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-xs text-slate-400">{item.kind === 'task' ? 'Task' : (item.platform || 'Social')}</p>
                          <p className="text-sm text-slate-100">{item.title || '-'}</p>
                          <p className="text-xs text-slate-500">{dueText(item.due_date || toIsoDate(item.date))}</p>
                          {item.cta && <p className="text-xs text-slate-400">CTA: {item.cta}</p>}
                        </div>
                        <button
                          onClick={() => {
                            if (item.kind === 'task') {
                              markCompleted({
                                id: item.id,
                                task_name: item.title,
                                assigned_to: item.assignee,
                                due_date: item.due_date,
                                status: item.status,
                              });
                            } else {
                              markSocialCompleted(item);
                            }
                          }}
                          disabled={completed || updating}
                          className="shrink-0 px-2.5 py-1 rounded text-xs bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-700 text-white"
                        >
                          {updating ? 'Updating...' : completed ? 'Completed' : 'Mark Completed'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              { key: 'todo' as const, label: 'To Do' },
              { key: 'in-progress' as const, label: 'In Progress' },
              { key: 'completed' as const, label: 'Completed' },
            ].map((col) => (
              <div key={col.key} className="bg-slate-800/60 border border-slate-700 rounded-lg p-3">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-200">{col.label}</h3>
                  <span className="text-xs text-slate-400">{kanbanColumns[col.key].length}</span>
                </div>
                <div className="space-y-2">
                  {kanbanColumns[col.key].length === 0 && (
                    <div className="rounded border border-slate-700 px-3 py-4 text-xs text-center text-slate-500">No items</div>
                  )}
                  {kanbanColumns[col.key].map((item) => {
                    const completed = item.status.toLowerCase().includes('complete');
                    const updating =
                      (item.kind === 'task' && updatingTaskId === item.id) ||
                      (item.kind === 'social' && updatingSocialId === item.id);
                    return (
                      <div key={`${item.kind}-${item.id}`} className="rounded border border-slate-700 bg-slate-900 px-3 py-2">
                        <div className="text-xs text-slate-400">{item.kind === 'task' ? 'Task' : (item.platform || 'Social')}</div>
                        <div className="text-sm text-slate-100 mt-1">{item.title || '-'}</div>
                        <div className="text-xs text-slate-500 mt-1">{dueText(item.due_date || toIsoDate(item.date))}</div>
                        <div className="mt-2 text-right">
                          <button
                            onClick={() => {
                              if (item.kind === 'task') {
                                markCompleted({
                                  id: item.id,
                                  task_name: item.title,
                                  assigned_to: item.assignee,
                                  due_date: item.due_date,
                                  status: item.status,
                                });
                              } else {
                                markSocialCompleted(item);
                              }
                            }}
                            disabled={completed || updating}
                            className="px-2.5 py-1 rounded text-xs bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-700 text-white"
                          >
                            {updating ? 'Updating...' : completed ? 'Completed' : 'Mark Completed'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
