import React, { FC } from 'react';

import { DeviceInfoCell } from 'apps/dashboard/features/devices/types/deviceInfoCell';
import { clientVersionLines } from 'utils/clientVersion';

/** The app and its version; a native shell (LG webOS, Android) gets the web client's version on a second line. */
const DeviceAppCell: FC<DeviceInfoCell> = ({ row }) => (
    <div>
        {clientVersionLines(row.original.AppName, row.original.AppVersion).map(line => (
            <div key={line}>{line}</div>
        ))}
    </div>
);

export default DeviceAppCell;
