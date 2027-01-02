import { CONFIG, type PlatformConfig } from '../config';
import type { ServiceRegistry } from './types';
import {
  createStaticAlertAdapter,
  createStaticAuthAdapter,
  createStaticBillingAdapter,
  createStaticRefreshAdapter,
} from './staticAdapters';
import {
  createHttpAlertAdapter,
  createHttpAuthAdapter,
  createHttpBillingAdapter,
  createHttpRefreshAdapter,
} from './httpAdapters';

export function createServiceRegistry(config: PlatformConfig = CONFIG): ServiceRegistry {
  if (config.mode === 'connected' && config.apiBaseUrl) {
    return {
      billing: createHttpBillingAdapter(config),
      auth: createHttpAuthAdapter(config),
      alerts: createHttpAlertAdapter(config),
      refresh: createHttpRefreshAdapter(config),
    };
  }
  return {
    billing: createStaticBillingAdapter(config),
    auth: createStaticAuthAdapter(),
    alerts: createStaticAlertAdapter(),
    refresh: createStaticRefreshAdapter(),
  };
}

export const services = createServiceRegistry();
export * from './types';
export * from './plans';
