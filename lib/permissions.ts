export type ProductRole = 'owner' | 'manager' | 'technician' | 'viewer';
export type ProductAction =
  | 'organization.manage'
  | 'members.manage'
  | 'assets.create'
  | 'assets.edit'
  | 'assets.retire'
  | 'plans.manage'
  | 'rcm.manage'
  | 'rcm.approve'
  | 'readings.record'
  | 'work_orders.create'
  | 'work_orders.assign'
  | 'work_orders.execute'
  | 'work_orders.validate'
  | 'reports.view'
  | 'audit.view';

const roleActions: Record<ProductRole, ReadonlySet<ProductAction>> = {
  owner: new Set<ProductAction>([
    'organization.manage',
    'members.manage',
    'assets.create',
    'assets.edit',
    'assets.retire',
    'plans.manage',
    'rcm.manage',
    'rcm.approve',
    'readings.record',
    'work_orders.create',
    'work_orders.assign',
    'work_orders.execute',
    'work_orders.validate',
    'reports.view',
    'audit.view',
  ]),
  manager: new Set<ProductAction>([
    'members.manage',
    'assets.create',
    'assets.edit',
    'assets.retire',
    'plans.manage',
    'rcm.manage',
    'rcm.approve',
    'readings.record',
    'work_orders.create',
    'work_orders.assign',
    'work_orders.execute',
    'work_orders.validate',
    'reports.view',
    'audit.view',
  ]),
  technician: new Set<ProductAction>([
    'assets.edit',
    'rcm.manage',
    'readings.record',
    'work_orders.execute',
    'reports.view',
  ]),
  viewer: new Set<ProductAction>(['reports.view']),
};

export function can(role: ProductRole, action: ProductAction) {
  return roleActions[role].has(action);
}
