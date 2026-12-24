import React from 'react';
import { hasPermission, Permission } from '@reportbd/shared';
import { useAuth } from '../../context/AuthContext.js';

export const PermissionGate: React.FC<{ permission: Permission; children: React.ReactNode }> = ({ permission, children }) => {
  const { user } = useAuth();
  return hasPermission(user?.roles ?? [], permission) ? <>{children}</> : null;
};
