import client from './client';

export const inviteHr = (data) => client.post('/admin/invite-hr', data).then((r) => r.data);
export const inviteInterviewer = (data) => client.post('/admin/invite-interviewer', data).then((r) => r.data);
export const listUsers = (params) => client.get('/admin/users', { params }).then((r) => r.data);
export const deactivateUser = (id) => client.patch(`/admin/users/${id}/deactivate`).then((r) => r.data);
export const activateUser = (id) => client.patch(`/admin/users/${id}/activate`).then((r) => r.data);
export const deleteUser = (id) => client.delete(`/admin/users/${id}`).then((r) => r.data);
