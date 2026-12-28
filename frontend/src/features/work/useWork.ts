import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@/features/auth/api';
import { changeOrder, getOrder, getOrders } from '@/features/orders/api';
import type { Page } from '@/shared/paging';
import { changeTo, lastChange } from '@/features/orders/orders';
import { isConflict } from '@/shared/http';
import { personName } from '@/shared/personName';
import { useLiveQuery } from '@/shared/useLiveQuery';
import { changeTask, getTasks, type Task } from './api';
import {
  continuePicking, continueRows, groupWork, type Job, type Kind, NO_PICKING, type Picking, type Row, withFinished,
  withGone, withStarted,
} from './work';

/** The list shows no more than this. Nobody needs more orders at once. */
export const MAX_JOBS = 100;

const workKey = (kind: Kind) => ['work', kind];

/** What the page to pick, pack or ship has loaded. */
type Loaded = { jobs: Row<Job>[]; hasMore: boolean; picking: Picking };

/** Everything on the page to pick, pack or ship. */
export function useWork(session: Session, kind: Kind) {
  const client = useQueryClient();
  const queryKey = workKey(kind);
  const { data, ...rest } = useLiveQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<Loaded> => {
      const [jobs, tasks] = await Promise.all([
        getJobs(session, kind, signal),
        kind === 'pick' ? getStarted(session, signal) : [],
      ]);
      const before = client.getQueryData<Loaded>(queryKey) ?? { jobs: [], picking: NO_PICKING };
      return {
        jobs: continueRows(before.jobs, jobs.items, knownUntil(jobs)),
        hasMore: hasMore(jobs),
        picking: continuePicking(before.picking, tasks),
      };
    },
    // A page that is opened again starts from the beginning.
    gcTime: 0,
  });
  return {
    /** Undefined while it is loading. */
    work: data && groupWork(data.jobs, data.picking),
    hasMore: data?.hasMore ?? false,
    ...rest,
  };
}

type Latest<Item> = Pick<Page<Item>, 'items' | 'totalItems'>;

const hasMore = ({ items, totalItems }: Latest<unknown>) => totalItems > items.length;

/** How many orders wait to be picked. Not the reserved orders: a new one gets its picking task a moment later. */
export function useTasksWaiting(session: Session) {
  return useLiveQuery({
    queryKey: ['work', 'waiting'],
    queryFn: async ({ signal }) => (await getTasks(session, { status: 'PENDING', size: 1 }, signal)).totalItems,
  });
}

function knownUntil(latest: Latest<{ createdAt: string }>) {
  const newest = latest.items.at(-1);
  return newest && hasMore(latest) ? Date.parse(newest.createdAt) : undefined;
}

/** All of them, so nobody loses sight of what they are picking. One page is nearly always enough. */
async function getStarted(session: Session, signal: AbortSignal) {
  const getPage = (page: number) => getTasks(session, { status: 'IN_PROGRESS', size: MAX_JOBS, page }, signal);
  const first = await getPage(0);
  const others = await Promise.all(Array.from({ length: first.totalPages - 1 }, (_, i) => getPage(i + 1)));
  return [first, ...others].flatMap(({ items }) => items);
}

/** Oldest first. */
async function getJobs(session: Session, kind: Kind, signal: AbortSignal): Promise<Latest<Job>> {
  if (kind === 'pick') {
    const { items, totalItems } = await getTasks(session, { status: 'PENDING', size: MAX_JOBS }, signal);
    return { items: items.map(({ id, ...task }) => ({ ...task, taskId: id })), totalItems };
  }
  const status = kind === 'pack' ? 'PICKED' : 'PACKED';
  const { items, totalItems } = await getOrders(session, { status, size: MAX_JOBS }, signal);
  return {
    items: items.map((order) => ({
      orderId: order.id,
      externalOrderId: order.externalOrderId,
      createdAt: order.createdAt,
      before: lastChange(order),
      items: order.items,
    })),
    totalItems,
  };
}

/** Shows at once what the server has confirmed. Refresh afterwards. */
function change(client: QueryClient, kind: Kind, update: (loaded: Loaded) => Partial<Loaded>) {
  const queryKey = workKey(kind);
  // An answer that is on its way does not know about this change yet.
  void client.cancelQueries({ queryKey });
  client.setQueryData<Loaded>(queryKey, (loaded) => loaded && { ...loaded, ...update(loaded) });
}

/** `lostTo` says who was faster, when someone was. */
export type Outcome = { started?: Task; lostTo?: string };

export function useDoJob(session: Session, kind: Kind, onDone: (outcome: Outcome) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (job: Job) => (kind === 'pick' ? startPicking(session, job) : packOrShip(session, kind, job)),
    onSuccess: (outcome, { orderId }) => {
      change(client, kind, ({ jobs, picking }) => ({
        jobs: withGone(jobs, orderId),
        picking: outcome.started ? withStarted(picking, outcome.started) : picking,
      }));
      onDone(outcome);
    },
    onSettled: () => void refreshAll(client),
  });
}

async function startPicking(session: Session, job: Job): Promise<Outcome> {
  try {
    return { started: await changeTask(session, job.taskId!, 'start') };
  } catch (error) {
    if (!isConflict(error)) throw error;
    const order = await getOrder(session, job.orderId);
    const cancelled = changeTo(order, 'CANCELLED');
    return {
      lostTo: cancelled
        ? `${personName(cancelled.by)} cancelled it`
        : `${personName(changeTo(order, 'PICKING')?.by ?? 'someone')} was first`,
    };
  }
}

/** The server also says yes when someone else has done it already. The history knows who it was. */
async function packOrShip(session: Session, kind: 'pack' | 'ship', job: Job): Promise<Outcome> {
  const order = await changeOrder(session, job.orderId, kind);
  const { by } = changeTo(order, kind === 'pack' ? 'PACKED' : 'SHIPPED')!;
  return by === session.username ? {} : { lostTo: `${personName(by)} was first` };
}

export function useFinishPicking(session: Session, onFinished: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (task: Task) => changeTask(session, task.id, 'complete'),
    onSuccess: (finished) => {
      change(client, 'pick', ({ picking }) => ({ picking: withFinished(picking, finished) }));
      onFinished();
    },
    onSettled: () => void refreshAll(client),
  });
}

/** Also the numbers in the menu. */
const refreshAll = (client: QueryClient) => client.invalidateQueries();
