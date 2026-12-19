export class Sheet {
    /**
     * @param {HTMLElement} root  the .sheet
     * @param {{ trigger: HTMLElement, backdrop: HTMLElement, onClose?: (reason: string) => void }} options
     */
    constructor(root: HTMLElement, { trigger, backdrop, onClose }: {
        trigger: HTMLElement;
        backdrop: HTMLElement;
        onClose?: (reason: string) => void;
    });
    form: Element;
    veil: ClothDrop;
    get isOpen(): any;
    open(): void;
    close(reason?: string): void;
    #private;
}
import { ClothDrop } from "./cloth-drop";
