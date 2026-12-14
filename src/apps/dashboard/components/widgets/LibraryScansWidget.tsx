import React, { useMemo } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import useLiveVirtualFolders from 'apps/dashboard/features/libraries/hooks/useLiveVirtualFolders';
import LibraryScanProgress from 'apps/dashboard/features/libraries/components/LibraryScanProgress';
import { libraryScan } from 'apps/dashboard/features/libraries/utils/libraryScan';
import globalize from 'lib/globalize';

import Widget from './Widget';

/** Every library that is scanning or queued, with its progress; hidden while none is. */
const LibraryScansWidget = () => {
    const { data: virtualFolders } = useLiveVirtualFolders();

    const busyLibraries = useMemo(() => (
        (virtualFolders ?? [])
            .map(virtualFolder => ({ virtualFolder, scan: libraryScan(virtualFolder) }))
            .filter(({ scan }) => scan.status !== 'idle')
    ), [ virtualFolders ]);

    if (busyLibraries.length == 0) return null;

    return (
        <Widget
            title={globalize.translate('HeaderLibraryScans')}
            href='/dashboard/libraries'
        >
            <Paper sx={{ padding: 2 }}>
                <Stack spacing={2} maxWidth={'330px'}>
                    {busyLibraries.map(({ virtualFolder, scan }) => (
                        <Box key={virtualFolder.ItemId}>
                            <Typography>{virtualFolder.Name}</Typography>
                            <LibraryScanProgress scan={scan} libraryId={virtualFolder.ItemId} />
                        </Box>
                    ))}
                </Stack>
            </Paper>
        </Widget>
    );
};

export default LibraryScansWidget;
