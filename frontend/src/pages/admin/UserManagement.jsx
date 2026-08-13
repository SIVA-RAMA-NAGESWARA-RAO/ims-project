import React, { useEffect, useState } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import * as adminApi from '../../api/admin';

const ROLE_PILL_CLASSES = {
  admin: 'bg-signal-light text-signal',
  hr: 'bg-brand-light text-brand',
  interviewer: 'bg-moss-light text-moss',
  candidate: 'bg-border dark:bg-border-dark text-muted dark:text-muted-dark',
};

const RolePill = ({ role }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium capitalize ${ROLE_PILL_CLASSES[role] || ROLE_PILL_CLASSES.candidate}`}>
    {role}
  </span>
);

const emptyInviteForm = { name: '', email: '', phone: '', role: 'hr' };

const UserManagement = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [inviteForm, setInviteForm] = useState(emptyInviteForm);
  const [inviting, setInviting] = useState(false);
  const [lastTempPassword, setLastTempPassword] = useState(null);

  const refresh = () => {
    setLoading(true);
    adminApi
      .listUsers({ role: roleFilter || undefined, page, limit: 20 })
      .then((data) => {
        setUsers(data.users);
        setTotalPages(data.totalPages);
      })
      .catch(() => showToast('Could not load users.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter, page]);

  const onInvite = async (e) => {
    e.preventDefault();
    setInviting(true);
    setLastTempPassword(null);
    try {
      const payload = { name: inviteForm.name, email: inviteForm.email, phone: inviteForm.phone };
      const result =
        inviteForm.role === 'hr' ? await adminApi.inviteHr(payload) : await adminApi.inviteInterviewer(payload);
      showToast(result.message || 'Invite sent.', 'success');
      // If SMTP isn't configured (or the send fails) the temp password is
      // still returned so the admin can hand it over another way.
      if (result.tempPassword) setLastTempPassword({ email: inviteForm.email, password: result.tempPassword });
      setInviteForm(emptyInviteForm);
      refresh();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not send invite.', 'error');
    } finally {
      setInviting(false);
    }
  };

  const onDeactivate = async (id) => {
    if (!confirm('Deactivate this account? They will be signed out everywhere and unable to log back in until reactivated.')) return;
    try {
      await adminApi.deactivateUser(id);
      showToast('User deactivated.', 'success');
      refresh();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not deactivate user.', 'error');
    }
  };

  const onActivate = async (id) => {
    try {
      await adminApi.activateUser(id);
      showToast('User re-activated.', 'success');
      refresh();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not activate user.', 'error');
    }
  };

  const onDelete = async (id, email) => {
    if (!confirm(`Permanently delete ${email}? This cannot be undone.`)) return;
    try {
      await adminApi.deleteUser(id);
      showToast('User deleted.', 'success');
      refresh();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not delete user.', 'error');
    }
  };

  return (
    <DashboardLayout title="User management">
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* ─── Invite form ─── */}
        <Card className="h-fit">
          <h2 className="font-display text-lg text-ink dark:text-ink-dark">Invite a user</h2>
          <p className="mt-1 text-sm text-muted dark:text-muted-dark">
            HR and interviewer accounts aren't self-service — invite them here. A temporary password is emailed to
            them (and shown here as a fallback if email isn't configured).
          </p>
          <form onSubmit={onInvite} className="mt-4 space-y-3">
            <Select label="Role" value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}>
              <option value="hr">HR</option>
              <option value="interviewer">Interviewer</option>
            </Select>
            <Input
              label="Full name"
              required
              value={inviteForm.name}
              onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              required
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
            />
            <Input
              label="Phone (optional)"
              value={inviteForm.phone}
              onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
            />
            <Button type="submit" className="w-full" disabled={inviting}>
              {inviting ? 'Sending invite…' : 'Send invite'}
            </Button>
          </form>

          {lastTempPassword && (
            <div className="mt-4 rounded-lg border border-dashed border-border dark:border-border-dark p-3">
              <p className="text-xs font-medium text-ink dark:text-ink-dark">
                Temporary password for {lastTempPassword.email}:
              </p>
              <p className="data-mono mt-1 select-all break-all text-sm text-brand">{lastTempPassword.password}</p>
              <p className="mt-1 text-xs text-muted dark:text-muted-dark">
                Share this with them securely — it won't be shown again. They should change it after logging in.
              </p>
            </div>
          )}
        </Card>

        {/* ─── User list ─── */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg text-ink dark:text-ink-dark">All users</h2>
            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="w-auto"
            >
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="hr">HR</option>
              <option value="interviewer">Interviewer</option>
              <option value="candidate">Candidate</option>
            </Select>
          </div>

          <div className="mt-4">
            {loading ? (
              <SkeletonList rows={5} />
            ) : users.length === 0 ? (
              <EmptyState title="No users found" message="Try a different role filter." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border dark:border-border-dark text-xs uppercase tracking-wide text-muted dark:text-muted-dark">
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Joined</th>
                      <th className="py-2 pr-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const isSelf = u._id === currentUser?._id;
                      return (
                        <tr key={u._id} className="border-b border-border dark:border-border-dark last:border-0">
                          <td className="py-2.5 pr-3 font-medium text-ink dark:text-ink-dark">
                            {u.name} {isSelf && <span className="text-muted dark:text-muted-dark">(you)</span>}
                          </td>
                          <td className="py-2.5 pr-3 text-muted dark:text-muted-dark">{u.email}</td>
                          <td className="py-2.5 pr-3">
                            <RolePill role={u.role} />
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className={u.isActive ? 'text-moss' : 'text-clay'}>
                              {u.isActive ? 'Active' : 'Deactivated'}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-muted dark:text-muted-dark">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="flex justify-end gap-2">
                              {u.isActive ? (
                                <Button
                                  variant="secondary"
                                  className="px-2.5 py-1 text-xs"
                                  disabled={isSelf}
                                  title={isSelf ? "You can't deactivate your own account" : undefined}
                                  onClick={() => onDeactivate(u._id)}
                                >
                                  Deactivate
                                </Button>
                              ) : (
                                <Button variant="secondary" className="px-2.5 py-1 text-xs" onClick={() => onActivate(u._id)}>
                                  Activate
                                </Button>
                              )}
                              <Button
                                variant="danger"
                                className="px-2.5 py-1 text-xs"
                                disabled={isSelf}
                                title={isSelf ? "You can't delete your own account" : undefined}
                                onClick={() => onDelete(u._id, u.email)}
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default UserManagement;
