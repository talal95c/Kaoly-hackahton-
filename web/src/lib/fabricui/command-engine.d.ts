export class CommandMenu {
    /**
     * @param {HTMLElement} root the .cmd element
     * @param {{ trigger: HTMLElement, backdrop: HTMLElement, groups: { name: string, items: { id: string, label: string, icon?: string, keys?: string[], words?: string, href?: string }[] }[], icons?: Record<string, string>, onRun?: (item: any) => void, onOpenChange?: (open: boolean) => void }} options
     *   groups: the commands (an item's icon names one of `icons`: inner SVG markup on the 24 grid)
     */
    constructor(root: HTMLElement, { trigger, backdrop, groups, icons, onRun, onOpenChange }: {
        trigger: HTMLElement;
        backdrop: HTMLElement;
        groups: {
            name: string;
            items: {
                id: string;
                label: string;
                icon?: string;
                keys?: string[];
                words?: string;
                href?: string;
            }[];
        }[];
        icons?: Record<string, string>;
        onRun?: (item: any) => void;
        onOpenChange?: (open: boolean) => void;
    });
    ids: string;
    groupsData: {
        name: string;
        items: {
            id: string;
            label: string;
            icon?: string;
            keys?: string[];
            words?: string;
            href?: string;
        }[];
    }[];
    icons: Record<string, string>;
    input: Element;
    list: Element;
    content: Element;
    inner: Element;
    veil: ClothDrop;
    ptr: number[];
    get isOpen(): any;
    open(): void;
    close(): void;
    /** (Fabric Kit) Stop the cloth's timers and frames when the component goes. */
    destroy(): void;
    options: any[];
    groups: HTMLDivElement[];
    empty: HTMLDivElement;
    visible: any[];
    active: any;
    #private;
}
import { ClothDrop } from "./cloth-drop";
