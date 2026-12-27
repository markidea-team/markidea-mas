// Permission keys are the single source of truth shared by the database seed,
// the navigation and every server action.
export const PERMISSIONS = {
  dashboardView: 'dashboard.view',
  clientsRead: 'clients.read',
  clientsWrite: 'clients.write',
  employeesRead: 'employees.read',
  employeesWrite: 'employees.write',
  usersManage: 'users.manage',
  tasksRead: 'tasks.read',
  tasksReadOwn: 'tasks.read_own',
  tasksWrite: 'tasks.write',
  tasksAssign: 'tasks.assign',
  timeTrack: 'time.track',
  timeApprove: 'time.approve',
  contentRead: 'content.read',
  contentWrite: 'content.write',
  reportsRead: 'reports.read',
  settingsManage: 'settings.manage'
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
