import React, { useCallback } from 'react';
import Box from '@mui/material/Box';
import CloseIcon from '@mui/icons-material/Close';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import globalize from 'lib/globalize';

import { useCancelLibraryScan } from '../api/useCancelLibraryScan';
import type { LibraryScan } from '../utils/libraryScan';

type LibraryScanProgressProps = {
    scan: LibraryScan;
    /** The library's ItemId, which its Cancel button cancels the scan of. */
    libraryId: string | null | undefined;
};

/**
 * A library's scan as a bar with its percent, or "Queued", each with a Cancel button; nothing while
 * the library is idle.
 */
const LibraryScanProgress = ({ scan, libraryId }: LibraryScanProgressProps) => {
    const cancelLibraryScan = useCancelLibraryScan();

    const handleCancelClick = useCallback(() => {
        if (libraryId) cancelLibraryScan.mutate(libraryId);
    }, [ cancelLibraryScan, libraryId ]);

    if (scan.status === 'idle') return null;

    const cancelButton = libraryId ? (
        <Tooltip title={globalize.translate('CancelLibraryScan')}>
            <span>
                <IconButton
                    size='small'
                    aria-label={globalize.translate('CancelLibraryScan')}
                    disabled={cancelLibraryScan.isPending}
                    onClick={handleCancelClick}
                    sx={{ ml: 0.5, p: 0.25 }}
                >
                    <CloseIcon fontSize='small' />
                </IconButton>
            </span>
        </Tooltip>
    ) : null;

    if (scan.status === 'queued') {
        return (
            <Box sx={{ display: 'flex', alignItems: 'center', height: '1.2rem' }}>
                <Typography variant='body2' color='text.secondary' sx={{ flexGrow: 1 }}>
                    {globalize.translate('LibraryScanQueued')}
                </Typography>
                {cancelButton}
            </Box>
        );
    }

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', height: '1.2rem' }}>
            <Box sx={{ width: '100%', mr: 1 }}>
                <LinearProgress variant='determinate' value={scan.percent} />
            </Box>
            <Typography variant='body2'>{`${Math.floor(scan.percent)}%`}</Typography>
            {cancelButton}
        </Box>
    );
};

export default LibraryScanProgress;
