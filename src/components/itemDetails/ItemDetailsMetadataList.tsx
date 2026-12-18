import React, { type FC } from 'react';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import type { NameGuidPair } from '@jellyfin/sdk/lib/generated-client/models/name-guid-pair';
import { PersonKind } from '@jellyfin/sdk/lib/generated-client/models/person-kind';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import LinkButton from 'elements/emby-button/LinkButton';
import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';
import { getLabelKey, getMetadataItems } from './itemDetailsMetadata';

interface ItemDetailsMetadataListProps {
    item: BaseItemDto;
    type: BaseItemKind | PersonKind;
    context: string;
}

const ItemDetailsMetadataList: FC<ItemDetailsMetadataListProps> = ({
    type,
    item,
    context
}) => {
    const items = getMetadataItems(type, item);

    if (!items?.length) {
        return null;
    }

    const labelKey = getLabelKey(type, items.length);

    return (
        <Box className='detailsGroupItem'>
            <Typography className='label'>
                {labelKey ? globalize.translate(labelKey) : null}
            </Typography>
            <Box className='focuscontainer-x'>
                {items.map((metadataItem, index) => (
                    <Box key={metadataItem.Id} component='span'>
                        {index > 0 ? ', ' : ''}
                        <LinkButton href={getLink(type, item, context, metadataItem)} className='button-link' style={{ color: 'inherit' }}>
                            {metadataItem.Name}
                        </LinkButton>
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

function getLink(type: BaseItemKind | PersonKind, item: BaseItemDto, context: string, metadataItem: NameGuidPair): string {
    const stubItem = {
        Id: metadataItem.Id,
        Name: metadataItem.Name,
        Type: getRouteType(type, context),
        ServerId: item.ServerId
    };

    return appRouter.getRouteUrl(stubItem, { context });
}

function getRouteType(type: BaseItemKind | PersonKind, context: string): string | null {
    switch (type) {
        case PersonKind.Author:
        case PersonKind.Narrator:
        case PersonKind.Creator:
        case PersonKind.Director:
        case PersonKind.Writer:
            return 'Person';
        case BaseItemKind.Studio:
            return 'Studio';
        case BaseItemKind.Genre:
            return context === 'music' ? 'MusicGenre' : 'Genre';
    }

    return null;
}

export default ItemDetailsMetadataList;
