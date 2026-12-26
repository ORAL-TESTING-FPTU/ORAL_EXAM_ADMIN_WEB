export type StaffRole = 'ADMIN' | 'COUNCIL' | 'PROCTOR';

/** UI policy mirrored by docs/role-permission-matrix.md in the API repository. */
export const rolePermissions = {
  ADMIN: {
    councilOperations: true,
    manageSessions: true,
    manageRoster: true,
    manageProctorAssignments: true,
    markAttendance: true,
    monitorProgress: true,
    viewSubmissions: true,
    moderateExam: true,
    viewStudentActivity: true,
    operateRecordings: true,
    manageAccounts: true,
    viewSystemHealth: true,
    viewAuditLog: true,
    gradeSubmissions: true,
  },
  COUNCIL: {
    councilOperations: true,
    manageSessions: true,
    manageRoster: true,
    manageProctorAssignments: true,
    markAttendance: true,
    monitorProgress: true,
    viewSubmissions: true,
    moderateExam: true,
    viewStudentActivity: true,
    operateRecordings: true,
    manageAccounts: false,
    viewSystemHealth: false,
    viewAuditLog: false,
    gradeSubmissions: true,
  },
  PROCTOR: {
    councilOperations: false,
    manageSessions: false,
    manageRoster: false,
    manageProctorAssignments: false,
    markAttendance: true,
    monitorProgress: true,
    viewSubmissions: true,
    moderateExam: true,
    viewStudentActivity: false,
    operateRecordings: false,
    manageAccounts: false,
    viewSystemHealth: false,
    viewAuditLog: false,
    gradeSubmissions: false,
  },
} as const satisfies Record<StaffRole, Record<string, boolean>>;

export function hasPermission(role: StaffRole | undefined, permission: keyof (typeof rolePermissions)['ADMIN']): boolean {
  return role ? rolePermissions[role][permission] : false;
}

export function canOperateExams(role: StaffRole | undefined): boolean {
  return hasPermission(role, 'councilOperations');
}
