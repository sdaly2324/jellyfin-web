import focusManager from 'components/focusManager';

/** Where the focus is in a row of cards. */
export interface RowFocus {
    itemId: string | null
    cardIndex: number
    /** Which of the card's controls has the focus, -1 for the card itself. */
    controlIndex: number
}

const getControls = (elem: Element): HTMLElement[] => focusManager.getFocusableElements(elem);

/** Reads where the focus is in a row; undefined when it is somewhere else. */
export function readRowFocus(row: HTMLElement): RowFocus | undefined {
    const focused = document.activeElement as HTMLElement | null;
    const cards = Array.from(row.children);
    const cardIndex = cards.findIndex(card => card.contains(focused));
    if (!focused || cardIndex === -1) return;

    return {
        itemId: cards[cardIndex].getAttribute('data-id'),
        cardIndex,
        controlIndex: getControls(cards[cardIndex]).indexOf(focused)
    };
}

/** Focuses the first card of the next row on the page, or of the row above when there is none. */
function focusNearbyRow(emptyRow: HTMLElement) {
    const controls = getControls(emptyRow.closest('.page') ?? document.body);
    const nextControl = controls.find(control => (
        emptyRow.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING
    ));
    if (nextControl) {
        focusManager.focus(nextControl);
        return;
    }

    const lastControl = controls[controls.length - 1];
    if (lastControl) focusManager.autoFocus(lastControl.closest('.focuscontainer-x') ?? lastControl.parentElement);
}

/**
 * Puts the focus back after a row was redrawn: on the same item, or at the same place in the row when that item is
 * gone, or on a nearby row when this one is now empty.
 */
export function restoreRowFocus(row: HTMLElement, { itemId, cardIndex, controlIndex }: RowFocus) {
    const cards = Array.from(row.children) as HTMLElement[];
    if (!cards.length) {
        focusNearbyRow(row);
        return;
    }

    const card = cards.find(({ dataset }) => itemId && dataset.id === itemId)
        ?? cards[Math.min(cardIndex, cards.length - 1)];
    const controls = getControls(card);
    const control = controlIndex === -1 ? card : controls[controlIndex] ?? controls[0] ?? card;
    focusManager.focus(control);
}
