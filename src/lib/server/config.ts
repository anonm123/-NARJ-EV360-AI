import 'server-only';
import { normalizeConfig } from '@/lib/founder/config-core';
import { read } from './db';

/** Kurucunun yönettiği uygulama yapılandırması (bakım modu, özellik bayrakları, minimum sürüm). */
export const getAppConfig = () => read((db) => normalizeConfig(db.config));
export const flagOn = async (key: string) => (await getAppConfig()).flags[key] !== false;
export const FLAG_OFF_MESSAGE = 'Bu özellik şu anda geçici olarak kapalı. Lütfen daha sonra tekrar deneyin.';
