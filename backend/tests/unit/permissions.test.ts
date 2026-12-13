import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLE_PERMISSION_MAP, ROLES } from '../../src/constants/permissions.js';

describe('RBAC Least-Privilege Permission Matrix', () => {
  it('grants General Manager full dashboard permissions', () => {
    const gmPerms = ROLE_PERMISSION_MAP[ROLES.GENERAL_MANAGER];
    for (const perm of Object.values(PERMISSIONS)) {
      expect(gmPerms).toContain(perm);
    }
  });

  it('restricts Housekeeping Supervisor from financial and booking data', () => {
    const hkPerms = ROLE_PERMISSION_MAP[ROLES.HOUSEKEEPING_SUPERVISOR];
    expect(hkPerms).toContain(PERMISSIONS.DASHBOARD_ROOMS_VIEW);
    expect(hkPerms).toContain(PERMISSIONS.DASHBOARD_ALERTS_VIEW);
    expect(hkPerms).not.toContain(PERMISSIONS.DASHBOARD_REVENUE_VIEW);
    expect(hkPerms).not.toContain(PERMISSIONS.DASHBOARD_PAYMENTS_VIEW);
    expect(hkPerms).not.toContain(PERMISSIONS.DASHBOARD_RESERVATIONS_VIEW);
  });

  it('restricts Accountant from room operations and alert mutations', () => {
    const accPerms = ROLE_PERMISSION_MAP[ROLES.ACCOUNTANT];
    expect(accPerms).toContain(PERMISSIONS.DASHBOARD_REVENUE_VIEW);
    expect(accPerms).toContain(PERMISSIONS.DASHBOARD_PAYMENTS_VIEW);
    expect(accPerms).not.toContain(PERMISSIONS.DASHBOARD_ROOMS_VIEW);
    expect(accPerms).not.toContain(PERMISSIONS.DASHBOARD_ALERTS_MANAGE);
  });
});
