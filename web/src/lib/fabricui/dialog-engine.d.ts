export class Dialog {
    /**
     * @param {HTMLElement} root  the .dlg element
     * @param {{ trigger: HTMLElement, backdrop: HTMLElement, onClose?: (reason: string) => void }} options
     */
    constructor(root: HTMLElement, { trigger, backdrop, onClose }: {
        trigger: HTMLElement;
        backdrop: HTMLElement;
        onClose?: (reason: string) => void;
    });
    inner: Element;
    veil: ClothDrop;
    get isOpen(): any;
    open(): void;
    close(reason?: string): void;
    #private;
}
import { ClothDrop } from "./cloth-drop";
