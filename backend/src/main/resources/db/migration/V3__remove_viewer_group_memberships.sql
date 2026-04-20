-- Everyone has implicit view access; group_memberships only stores elevated roles (owner / analyst).
DELETE FROM group_memberships
WHERE role = 'VIEWER';
