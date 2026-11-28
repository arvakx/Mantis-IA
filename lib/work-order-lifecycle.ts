export type WorkOrderStatus =
  | 'open'
  | 'assigned'
  | 'in_progress'
  | 'blocked'
  | 'completed'
  | 'validated'
  | 'cancelled';

const transitions: Record<WorkOrderStatus, readonly WorkOrderStatus[]> = {
  open: ['assigned', 'in_progress', 'blocked', 'cancelled'],
  assigned: ['assigned', 'in_progress', 'blocked', 'cancelled'],
  in_progress: ['blocked', 'completed', 'cancelled'],
  blocked: ['in_progress', 'assigned', 'cancelled'],
  completed: ['validated', 'in_progress'],
  validated: [],
  cancelled: [],
};

export function canTransitionWorkOrder(from: WorkOrderStatus, to: WorkOrderStatus) {
  return transitions[from].includes(to);
}

export function isOpenWorkOrder(status: WorkOrderStatus) {
  return status !== 'validated' && status !== 'cancelled';
}

export function workOrderStatusLabel(status: WorkOrderStatus) {
  const labels: Record<WorkOrderStatus, string> = {
    open: 'Pendiente',
    assigned: 'Asignada',
    in_progress: 'En ejecución',
    blocked: 'Bloqueada',
    completed: 'Por validar',
    validated: 'Validada',
    cancelled: 'Cancelada',
  };
  return labels[status];
}
