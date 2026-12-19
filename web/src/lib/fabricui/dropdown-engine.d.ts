export class DropdownMenu {
    /**
     * @param {HTMLElement} root
     * @param {{ items: any[], onSelect?: (item: any) => void }} options
     */
    constructor(root: HTMLElement, { items, onSelect }: {
        items: any[];
        onSelect?: (item: any) => void;
    });
    root: HTMLElement;
    onSelect: (item: any) => void;
    ids: string;
    ac: AbortController;
    trigger: Element;
    sub: Element;
    inner: Element;
    main: {
        menu: any;
        items: any[];
        active: number;
    };
    subLevel: any;
    grace: {
        tri: any[][];
        until: number;
    };
    get isOpen(): boolean;
    open({ focusFirst, focusLast }?: {
        focusFirst?: boolean;
        focusLast?: boolean;
    }): void;
    close({ focus }?: {
        focus?: boolean;
    }): void;
    toggle(): void;
    lastHover: {
        i: any;
        pt: any[];
    };
    /** Taken down (mount() removes its listeners): stop the cloth's timers. */
    destroy(): void;
    #private;
}
