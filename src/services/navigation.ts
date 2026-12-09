import { router } from 'expo-router';
export type FormKind = 'project' | 'client' | 'invoice' | 'expense' | 'task';
export const edit = (kind: FormKind, params: Record<string, string> = {}) =>
  router.push({ pathname: '/edit/[kind]', params: { ...params, kind } });
export const openProject = (id: string) =>
  router.push({ pathname: '/project/[id]', params: { id } });
export const openClient = (id: string) => router.push({ pathname: '/client/[id]', params: { id } });
export const openInvoice = (id: string) =>
  router.push({ pathname: '/invoice/[id]', params: { id } });
export const openTask = (id: string, projectId: string) =>
  router.push({ pathname: '/task/[id]', params: { id, projectId } });
export const settings = (section: string) =>
  router.push({ pathname: '/settings/[section]', params: { section } });
