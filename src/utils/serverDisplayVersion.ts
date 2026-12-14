import type { SystemInfo } from '@jellyfin/sdk/lib/generated-client/models/system-info';
import { getDisplayVersion } from '@jellyfin/sdk/lib/utils/versioning';

/**
 * System info from Sean's fork server, which adds `InformationalVersion`: the fork build's stamp
 * (`<upstream>-sean.<n>`), null on a stock server. The SDK's generated type doesn't know the field.
 */
type ForkSystemInfo = Pick<SystemInfo, 'Version'> & {
    InformationalVersion?: string | null;
};

/**
 * The server version to show people: the fork stamp when the server has one, else upstream's
 * MAJOR.MINOR. Display only: compatibility checks keep comparing `Version`.
 */
export const serverDisplayVersion = (systemInfo: ForkSystemInfo | undefined) =>
    systemInfo?.InformationalVersion || getDisplayVersion(systemInfo?.Version);
