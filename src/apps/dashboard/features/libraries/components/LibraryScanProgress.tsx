import React from 'react';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';

import globalize from 'lib/globalize';

import type { LibraryScan } from '../utils/libraryScan';

type LibraryScanProgressProps = {
    scan: LibraryScan;
};

/** A library's scan as a bar with its percent, or "Queued"; nothing while it is idle. */
const LibraryScanProgress = ({ scan }: LibraryScanProgressProps) => {
    if (scan.status === 'idle') return null;

    if (scan.status === 'queued') {
        return (
            <Typography variant='body2' color='text.secondary'>
                {globalize.translate('LibraryScanQueued')}
            </Typography>
        );
    }

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', height: '1.2rem' }}>
            <Box sx={{ width: '100%', mr: 1 }}>
                <LinearProgress variant='determinate' value={scan.percent} />
            </Box>
            <Typography variant='body2'>{`${Math.floor(scan.percent)}%`}</Typography>
        </Box>
    );
};

export default LibraryScanProgress;
