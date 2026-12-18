import React, { type FC } from 'react';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import LinkButton from 'elements/emby-button/LinkButton';
import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';
import { formatSeriesPosition, hasSeriesRow } from './audioBookSeries';

interface AudioBookSeriesRowProps {
    item: BaseItemDto;
    /** Books in the series folder, placeholders included; undefined while unknown. */
    bookCount?: number;
    context: string;
}

/** The details page's Series row for an audiobook: the series name (a link to its folder), then "N/total". */
const AudioBookSeriesRow: FC<AudioBookSeriesRowProps> = ({ item, bookCount, context }) => {
    if (!hasSeriesRow(item)) {
        return null;
    }

    const position = formatSeriesPosition(item.IndexNumber, bookCount);
    const seriesFolderUrl = item.ParentId ? appRouter.getRouteUrl({
        Id: item.ParentId,
        Name: item.SeriesName,
        Type: BaseItemKind.Folder,
        IsFolder: true,
        ServerId: item.ServerId
    }, { context }) : null;

    return (
        <Box className='detailsGroupItem audioBookSeriesRow'>
            <Typography className='label'>
                {globalize.translate('Series')}
            </Typography>
            <Box className='focuscontainer-x'>
                {seriesFolderUrl ? (
                    <LinkButton href={seriesFolderUrl} className='button-link' style={{ color: 'inherit' }}>
                        {item.SeriesName}
                    </LinkButton>
                ) : item.SeriesName}
                {position && <span className='audioBookSeriesPosition'>{` ${position}`}</span>}
            </Box>
        </Box>
    );
};

export default AudioBookSeriesRow;
